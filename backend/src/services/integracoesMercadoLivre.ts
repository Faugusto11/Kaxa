import { db } from "../utils/banco.js";
import {
    buscarConfiguracaoMercadoLivre,
    buscarEnvioMercadoLivre,
    buscarPagamentoMercadoPago,
    buscarPedidosDoEnvioML,
    buscarPedidoMercadoLivrePorId,
    buscarRecursoPromocaoMercadoLivre,
    obterTokenAcessoMercadoLivre,
} from "../utils/mercadoLivre.js";
import { sincronizarPromocoesItem } from "./promocoes.js";
import { buscarIdAnuncioPorCodigoItemML, removerAnuncioExcluidoNoML, sincronizarAnuncioIndividual } from "./anuncios.js";
import {
    buscarVendaDetalhe,
    buscarVendaPorCodigo,
    FaltaEstoque,
    marcarVendaCancelada,
    processarPedidoVenda,
    reverterBaixaEstoque,
} from "./vendas.js";
import { envioParaDespachar } from "./envios.js";
import { criarNotificacao } from "./notificacoes.js";
import { verificarAlertas } from "./alertas.js";
import { buscarConfiguracaoSistema } from "./configuracao.js";
import { NotificacaoMercadoLivre, NotificacaoMercadoLivreLog } from "../models/mercadoLivre.js";
import { CAMPANHAS_ATIVAS } from "../models/promocoes.js";
import { esquecerCacheML } from "../utils/cacheML.js";

// Tópicos aceitos hoje (#43, #44). "shipments" só avisa que o envio ficou pronto para despacho: a
// situação dele é lida na hora pela tela de vendas (services/envios.ts).
// "public_offers" e "public_candidates" são as promoções (#51): oferta criada ou mudou de status, e
// item convidado para uma campanha.
const TOPICOS_PROMOCAO = new Set(CAMPANHAS_ATIVAS ? ["public_offers", "public_candidates"] : []);
const TOPICOS_PROCESSADOS = new Set(["orders_v2", "items", "items_prices", "payments", "shipments", ...TOPICOS_PROMOCAO]);

// Só o resultado final de uma disputa devolve mercadoria ao estoque. "in_mediation" é o meio do
// caminho — a mediação pode terminar sem estorno — e por isso é auditado sem reverter nada.
const STATUS_PAGAMENTO_ESTORNADO = new Set(["refunded", "charged_back"]);

// O recurso vem como um path ("/orders/123", "/items/MLB456"); só o último segmento importa.
const extrairIdDoRecurso = (resource: string): string => resource.split("/").filter(Boolean).pop() ?? "";

const validarNotificacaoDaContaConectada = async (
    notificacao: NotificacaoMercadoLivre,
): Promise<boolean> => {
    const [configuracaoSistema, configuracaoToken] = await Promise.all([
        buscarConfiguracaoSistema(),
        buscarConfiguracaoMercadoLivre(),
    ]);

    const clientIdEsperado = configuracaoSistema.client_id_ml_configuracao_sistema;
    const idUsuarioEsperado = configuracaoToken?.id_usuario_token_mercado_livre;

    if (!clientIdEsperado || !idUsuarioEsperado) return false;

    return (
        String(notificacao.application_id) === String(clientIdEsperado) &&
        String(notificacao.user_id) === String(idUsuarioEsperado)
    );
};

const brl = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// "Vestido Midi Floral · 2 un. · R$ 259,80" — o que foi vendido, para a notificação.
const resumoDaVenda = async (idVenda: number) => {
    const venda = await buscarVendaDetalhe(idVenda);
    const [primeiro] = venda.itens;
    const nome = primeiro?.nome_produto ?? primeiro?.titulo_anuncio ?? `Pedido ${venda.cod_venda}`;
    const unidades = venda.itens.reduce((soma, i) => soma + i.quantidade_venda_item, 0);
    const total = venda.itens.reduce((soma, i) => soma + i.valor_venda_item * i.quantidade_venda_item, 0);
    const outros = venda.itens.length > 1 ? ` + ${venda.itens.length - 1}` : "";
    return `${nome}${outros}${unidades > 1 ? ` · ${unidades} un.` : ""} · ${brl(total)}`;
};

// Só pela notificação do ML: a sincronização inicial traz vendas antigas e avisaria de todas.
export const avisarFaltaEstoque = async (idVenda: number, faltas: FaltaEstoque[]) => {
    for (const { id_produto, nome_produto, vendida, havia } of faltas) {
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "vendas",
            tipo: "estoque_conferir",
            titulo: "Vendido sem estoque",
            texto: `${nome_produto} · vendeu ${vendida}, havia ${havia}`,
            link: `/produtos/view/${id_produto}`,
            chave: `estoque-faltou:${idVenda}:${id_produto}`,
        });
    }
};

// O cancelamento devolve a quantidade vendida inteira, e parte dela não tinha saído do estoque.
export const avisarDevolucaoSemSaldo = async (idVenda: number) => {
    const faltas = (await db.query(
        "select chave_notificacao from notificacao where chave_notificacao like ?",
        [`estoque-faltou:${idVenda}:%`],
    )) as { chave_notificacao: string }[];
    for (const { chave_notificacao } of faltas) {
        const idProduto = Number(chave_notificacao.split(":")[2]);
        const [produto] = (await db.query("select nome_produto from produto where id_produto = ?", [idProduto])) as { nome_produto: string }[];
        if (!produto) continue;
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "vendas",
            tipo: "estoque_conferir",
            titulo: "Confira o estoque",
            texto: `${produto.nome_produto} · a venda cancelada tinha saído sem estoque`,
            link: `/produtos/view/${idProduto}`,
            chave: `estoque-conferir:${idVenda}:${idProduto}`,
        });
    }
};

const processarPedido = async (notificacao: NotificacaoMercadoLivre): Promise<string> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const idPedido = extrairIdDoRecurso(notificacao.resource);
    const pedido = await buscarPedidoMercadoLivrePorId(accessToken, idPedido);
    const processado = await processarPedidoVenda(pedido);

    if (!processado) {
        throw {
            ignorada: true,
            motivo: `Pedido ${idPedido} com status '${pedido.status}' ainda não é venda paga nem cancelada.`,
        };
    }

    const { idVenda, inserida, baixaEstoqueAplicada, faltas, estoqueDevolvido, avisos } = processado;

    // A chave é a venda, não a notificação do ML: o mesmo pedido chega em vários eventos.
    if (inserida && !estoqueDevolvido) {
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "vendas",
            tipo: "nova_venda",
            titulo: "Nova venda",
            texto: await resumoDaVenda(idVenda),
            link: `/financeiro/vendas/${idVenda}`,
            chave: `venda-nova:${idVenda}`,
        });
    }
    if (estoqueDevolvido) {
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "vendas",
            tipo: "venda_cancelada",
            titulo: "Venda cancelada",
            texto: `#${pedido.id} · ${await resumoDaVenda(idVenda)}`,
            link: `/financeiro/vendas/${idVenda}`,
            chave: `venda-cancelada:${idVenda}`,
        });
        await avisarDevolucaoSemSaldo(idVenda);
    }
    await avisarFaltaEstoque(idVenda, faltas);
    void verificarAlertas();

    const partes = [inserida ? "venda inserida" : "venda atualizada"];
    if (baixaEstoqueAplicada) partes.push("baixa de estoque aplicada");
    if (faltas.length > 0) partes.push("vendido sem estoque");
    if (estoqueDevolvido) partes.push("pedido cancelado, estoque devolvido");
    if (avisos.length > 0) partes.push(...avisos);
    return partes.join("; ");
};

const processarItem = async (notificacao: NotificacaoMercadoLivre): Promise<string> => {
    const codigoItemML = extrairIdDoRecurso(notificacao.resource);
    const idAnuncio = await buscarIdAnuncioPorCodigoItemML(codigoItemML);

    if (!idAnuncio) {
        throw { ignorada: true, motivo: `Item ${codigoItemML} ainda não foi sincronizado localmente.` };
    }
    const antes = await estadoDoAnuncio(idAnuncio);

    // Exclusão vem antes da ressincronização: um item apagado no ML não tem estado para copiar, e
    // insistir em ressincronizá-lo deixaria o registro local encalhado como encerrado para sempre.
    if (await removerAnuncioExcluidoNoML(idAnuncio, codigoItemML)) {
        return `Item ${codigoItemML} foi excluído no Mercado Livre; registro local #${idAnuncio} removido.`;
    }

    await sincronizarAnuncioIndividual(idAnuncio);
    // Edição feita pelo próprio sistema já gravou o estado novo antes do webhook: aí antes e depois
    // são iguais e nada é notificado. Só o que mudou do lado do ML vira notificação.
    await notificarMudancaDoAnuncio(idAnuncio, antes, await estadoDoAnuncio(idAnuncio));

    // Mudança de preço é o sinal mais confiável de promoção: começar, terminar ou cair (aumentar o
    // preço derruba o desconto) mexem no preço do item. Falhar aqui não desfaz a ressincronização.
    let promocoes = "";
    if (!CAMPANHAS_ATIVAS) return `Anúncio local #${idAnuncio} ressincronizado a partir do item ${codigoItemML}.`;
    try {
        const total = await sincronizarPromocoesItem(await obterTokenAcessoMercadoLivre(), codigoItemML);
        promocoes = total > 0 ? ` ${total} promoção(ões) atualizada(s).` : "";
    } catch (erro) {
        console.error(`Falha ao atualizar promoções do item ${codigoItemML}:`, erro);
        promocoes = " Promoções não atualizadas (erro na consulta).";
    }
    return `Anúncio local #${idAnuncio} ressincronizado a partir do item ${codigoItemML}.${promocoes}`;
};

type EstadoAnuncio = { status: string; titulo: string; preco: number | null } | null;

const estadoDoAnuncio = async (idAnuncio: number): Promise<EstadoAnuncio> => {
    const [linha] = (await db.query(
        `select a.status_anuncio as status, a.titulo_anuncio as titulo, min(ai.valor_venda_anuncio_item) as preco
         from anuncio a left join anuncio_item ai on ai.id_anuncio = a.id_anuncio
         where a.id_anuncio = ? group by a.id_anuncio`,
        [idAnuncio],
    )) as { status: string; titulo: string; preco: number | string | null }[];
    return linha ? { status: linha.status, titulo: linha.titulo, preco: linha.preco === null ? null : Number(linha.preco) } : null;
};

const ROTULO_STATUS_NOTIFICADO: Record<string, string> = {
    pausado: "Anúncio pausado no Mercado Livre",
    encerrado: "Anúncio encerrado no Mercado Livre",
    em_analise: "Anúncio em análise no Mercado Livre",
    ativo: "Anúncio reativado no Mercado Livre",
};

const notificarMudancaDoAnuncio = async (idAnuncio: number, antes: EstadoAnuncio, depois: EstadoAnuncio) => {
    if (!antes || !depois) return;
    const momento = Date.now();
    if (antes.status !== depois.status && ROTULO_STATUS_NOTIFICADO[depois.status]) {
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "geral",
            tipo: `anuncio_${depois.status}`,
            titulo: ROTULO_STATUS_NOTIFICADO[depois.status],
            texto: depois.titulo,
            link: `/anuncios/editar/${idAnuncio}`,
            chave: `anuncio-status:${idAnuncio}:${depois.status}:${momento}`,
        });
    }
    if (antes.preco !== null && depois.preco !== null && antes.preco !== depois.preco) {
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "geral",
            tipo: "preco_alterado",
            titulo: "Preço alterado no Mercado Livre",
            texto: `${depois.titulo} · ${brl(antes.preco)} → ${brl(depois.preco)}`,
            link: `/anuncios/editar/${idAnuncio}`,
            chave: `anuncio-preco:${idAnuncio}:${momento}`,
        });
    }
};

// Oferta ou convite de promoção mudou. O recurso não diz o item: busca a oferta para achá-lo e
// regrava as promoções dele inteiras — mais simples e mais seguro do que aplicar a diferença.
const processarPromocao = async (notificacao: NotificacaoMercadoLivre): Promise<string> => {
    const accessToken = await obterTokenAcessoMercadoLivre();

    // O id da oferta costuma trazer o item ("OFFER-MLB123-0001"); quando não traz, busca o recurso.
    let codigoItemML = notificacao.resource.match(/MLB\d+/i)?.[0]?.toUpperCase() ?? null;
    if (!codigoItemML) {
        const recurso = await buscarRecursoPromocaoMercadoLivre(accessToken, notificacao.resource);
        const candidato = recurso.item_id ?? recurso.id;
        codigoItemML = typeof candidato === "string" && /^MLB\d+$/i.test(candidato) ? candidato.toUpperCase() : null;
    }

    if (!codigoItemML) {
        throw { ignorada: true, motivo: `Promoção ${notificacao.resource} sem item identificável.` };
    }
    if (!(await buscarIdAnuncioPorCodigoItemML(codigoItemML))) {
        throw { ignorada: true, motivo: `Item ${codigoItemML} ainda não foi sincronizado localmente.` };
    }

    const total = await sincronizarPromocoesItem(accessToken, codigoItemML);
    return `Promoções do item ${codigoItemML} atualizadas (${total} em vigor ou convite).`;
};

// Estorno de um pagamento já processado como pago: devolve ao estoque o que a venda baixou (#44).
// O pedido do marketplace é alcançado pelo vínculo que o próprio pagamento carrega — `order.id`
// (formato atual) ou `order_id` (formato antigo); sem nenhum dos dois é cobrança avulsa do Mercado
// Pago, sem pedido do Mercado Livre, e não há o que estornar aqui.
const processarPagamento = async (notificacao: NotificacaoMercadoLivre): Promise<string> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const idPagamento = extrairIdDoRecurso(notificacao.resource);
    // Desde 30/08/2026 o ML exige app separado do Mercado Pago: sem os escopos urn:mp o pagamento não
    // é legível. O reembolso chega também pelo orders_v2 (pedido "cancelled"); só a contestação no
    // cartão pode não chegar por lá.
    const pagamento = await buscarPagamentoMercadoPago(accessToken, idPagamento).catch((erro) => {
        if (erro?.status === 401 || erro?.status === 403) {
            throw { ignorada: true, motivo: `Pagamento ${idPagamento}: o aplicativo não tem acesso ao Mercado Pago; o cancelamento chega pelo pedido.` };
        }
        throw erro;
    });

    if (!STATUS_PAGAMENTO_ESTORNADO.has(pagamento.status)) {
        throw {
            ignorada: true,
            motivo:
                pagamento.status === "in_mediation"
                    ? `Pagamento ${idPagamento} em mediação — auditado, sem reversão até o desfecho.`
                    : `Pagamento ${idPagamento} com status '${pagamento.status}' não exige reversão de estoque.`,
        };
    }

    const codVenda = pagamento.order?.id ?? pagamento.order_id;
    if (!codVenda) {
        throw {
            ignorada: true,
            motivo: `Pagamento ${idPagamento} não tem pedido do Mercado Livre associado.`,
        };
    }

    const venda = await buscarVendaPorCodigo(String(codVenda));
    if (!venda) {
        throw {
            ignorada: true,
            motivo: `Pedido ${codVenda} do pagamento ${idPagamento} nunca foi sincronizado localmente.`,
        };
    }

    const estoqueRevertido = await reverterBaixaEstoque(venda.id_venda);
    await marcarVendaCancelada(venda.id_venda);
    await criarNotificacao({
        origem: "mercado_livre",
        grupo: "vendas",
        tipo: "estorno",
        titulo: pagamento.status === "charged_back" ? "Contestação no cartão" : "Pagamento estornado",
        texto: `#${codVenda} · ${await resumoDaVenda(venda.id_venda)}`,
        link: `/financeiro/vendas/${venda.id_venda}`,
        chave: `estorno:${idPagamento}`,
    });
    if (estoqueRevertido) await avisarDevolucaoSemSaldo(venda.id_venda);
    void verificarAlertas();

    const detalhe = `Pagamento ${idPagamento} (${pagamento.status}${
        pagamento.status_detail ? `/${pagamento.status_detail}` : ""
    }) do pedido ${codVenda}: venda #${venda.id_venda} cancelada`;

    // Sem reversão aqui não é erro: ou a baixa nunca chegou a ser aplicada (pedido que nunca ficou
    // pago), ou este mesmo estorno já foi processado numa entrega anterior da notificação.
    return estoqueRevertido
        ? `${detalhe}; estoque devolvido.`
        : `${detalhe}; estoque não estava baixado, nada a devolver.`;
};

// Avisa uma vez por envio que ele já pode ser despachado (e ter a nota emitida).
const processarEnvio = async (notificacao: NotificacaoMercadoLivre): Promise<string> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const idEnvio = extrairIdDoRecurso(notificacao.resource);
    const envio = await buscarEnvioMercadoLivre(accessToken, idEnvio);
    const situacao = [envio.status, envio.substatus].filter(Boolean).join("/");
    if (!envioParaDespachar(envio)) {
        throw { ignorada: true, motivo: `Envio ${idEnvio} em '${situacao}': nada a despachar.` };
    }

    for (const codVenda of await buscarPedidosDoEnvioML(accessToken, idEnvio)) {
        const venda = await buscarVendaPorCodigo(codVenda);
        if (!venda || venda.status_venda !== "pago") continue;
        await criarNotificacao({
            origem: "mercado_livre",
            grupo: "vendas",
            tipo: "envio_pronto",
            titulo: "Pronto para enviar",
            texto: `#${codVenda} · ${await resumoDaVenda(venda.id_venda)}`,
            link: `/financeiro/vendas/${venda.id_venda}`,
            chave: `envio-pronto:${idEnvio}`,
        });
        return `Envio ${idEnvio} pronto para despacho (${situacao}), venda #${venda.id_venda}.`;
    }
    throw { ignorada: true, motivo: `Envio ${idEnvio} sem venda paga sincronizada localmente.` };
};

// Processa uma notificação já validada quanto ao formato (ver controllers/integracoesMercadoLivre.ts)
// e grava o resultado em notificacao_mercado_livre para auditoria — o ML não garante entrega única
// nem ordem, então o mesmo "_id" pode chegar mais de uma vez; cada tentativa gera uma linha própria.
export const processarNotificacaoMercadoLivre = async (
    notificacao: NotificacaoMercadoLivre,
): Promise<void> => {
    let status: "processada" | "ignorada" | "erro" = "ignorada";
    let detalhe = "";

    // Pedido, envio ou pagamento mudou: a próxima consulta de tela lê do ML.
    if (["orders_v2", "shipments", "payments"].includes(notificacao.topic)) {
        esquecerCacheML(notificacao.topic === "shipments" ? `envios:${extrairIdDoRecurso(notificacao.resource)}` : "envios:pedidos");
        esquecerCacheML("documentos:");
    }

    try {
        const contaConfere = await validarNotificacaoDaContaConectada(notificacao);
        if (!contaConfere) {
            detalhe = "Notificação de conta/aplicação diferente da conectada — ignorada.";
        } else if (!TOPICOS_PROCESSADOS.has(notificacao.topic)) {
            detalhe = `Tópico '${notificacao.topic}' não é tratado por este sistema.`;
        } else if (notificacao.topic === "shipments") {
            detalhe = await processarEnvio(notificacao);
            status = "processada";
        } else if (notificacao.topic === "orders_v2") {
            detalhe = await processarPedido(notificacao);
            status = "processada";
        } else if (TOPICOS_PROMOCAO.has(notificacao.topic)) {
            detalhe = await processarPromocao(notificacao);
            status = "processada";
        } else if (notificacao.topic === "payments") {
            detalhe = await processarPagamento(notificacao);
            status = "processada";
        } else {
            detalhe = await processarItem(notificacao);
            status = "processada";
        }
    } catch (error) {
        const erroIgnorado = error as { ignorada?: boolean; motivo?: string };
        if (erroIgnorado?.ignorada) {
            status = "ignorada";
            detalhe = erroIgnorado.motivo ?? "Ignorada.";
        } else {
            status = "erro";
            detalhe = error instanceof Error ? error.message : JSON.stringify(error);
            console.error("Erro ao processar notificação do Mercado Livre:", notificacao, error);
        }
    }

    await db.query(
        `insert into notificacao_mercado_livre (
            codigo_notificacao_mercado_livre, topico_notificacao_mercado_livre,
            recurso_notificacao_mercado_livre, payload_notificacao_mercado_livre,
            status_notificacao_mercado_livre, detalhe_notificacao_mercado_livre
        ) values (?, ?, ?, ?, ?, ?)`,
        [notificacao._id, notificacao.topic, notificacao.resource, JSON.stringify(notificacao), status, detalhe],
    );
};

// Toda notificação aceita grava uma linha, então a auditoria cresce sem parar (#49). 90 dias cobrem
// qualquer investigação de venda ou estorno; o que é mais antigo já foi resolvido ou esquecido.
const DIAS_AUDITORIA_NOTIFICACOES = 90;
const INTERVALO_EXPURGO_MS = 24 * 60 * 60_000;

const expurgarNotificacoesAntigas = async () => {
    try {
        const resultado = await db.query(
            `delete from notificacao_mercado_livre
             where recebida_em_notificacao_mercado_livre < now() - interval ? day`,
            [DIAS_AUDITORIA_NOTIFICACOES],
        );
        const apagadas = Number(resultado.affectedRows ?? 0);
        if (apagadas > 0) console.log(`Auditoria do ML: ${apagadas} notificações com mais de ${DIAS_AUDITORIA_NOTIFICACOES} dias apagadas.`);
        // Mesmo prazo para o registro de uso dos tokens de integração (#47).
        await db.query(
            `delete from uso_token_integracao_externa where data_uso_token_integracao_externa < now() - interval ? day`,
            [DIAS_AUDITORIA_NOTIFICACOES],
        );
    } catch (erro) {
        console.error("Falha ao expurgar notificações antigas do Mercado Livre:", erro);
    }
};

// Roda na subida e depois uma vez por dia.
export const iniciarExpurgoNotificacoes = () => {
    void expurgarNotificacoesAntigas();
    setInterval(expurgarNotificacoesAntigas, INTERVALO_EXPURGO_MS).unref();
};

export const listarNotificacoesMercadoLivre = async (limite = 50): Promise<NotificacaoMercadoLivreLog[]> => {
    const linhas = (await db.query(
        `select
            id_notificacao_mercado_livre, codigo_notificacao_mercado_livre, topico_notificacao_mercado_livre,
            recurso_notificacao_mercado_livre, status_notificacao_mercado_livre,
            detalhe_notificacao_mercado_livre, recebida_em_notificacao_mercado_livre
        from notificacao_mercado_livre
        order by id_notificacao_mercado_livre desc
        limit ?`,
        [limite],
    )) as NotificacaoMercadoLivreLog[];

    return linhas;
};

import { randomBytes } from "node:crypto";
import { db, termoLike } from "../utils/banco.js";
import { filtrarPeriodo } from "../utils/periodo.js";
import {
    baixarArquivoMercadoLivre,
    baixarEtiquetaMercadoLivre,
    buscarConfiguracaoMercadoLivre,
    buscarCustoEnvioVendedorML,
    buscarEnvioMercadoLivre,
    buscarNotaFiscalPedidoMercadoLivre,
    buscarPedidoMercadoLivrePorId,
    buscarPedidosDoCarrinhoML,
    buscarPedidosMercadoLivre,
    emitirNotaFiscalMercadoLivre,
    EnvioMercadoLivre,
    obterTokenAcessoMercadoLivre,
} from "../utils/mercadoLivre.js";
import { comCacheML, esquecerCacheML, SEGUNDO } from "../utils/cacheML.js";
import { PedidoMercadoLivre } from "../models/mercadoLivre.js";
import { importarAnuncioVendidoML, limitarEstoqueAnunciadoAoProduto } from "./anuncios.js";
import { DadosVendaManual, FiltroVendas, ResultadoSincronizacaoVendas, Venda, VendaDetalhe, VendaItemDetalhe } from "../models/vendas.js";
import { diaLiberacaoEnvio } from "./envios.js";
import { ErroController } from "../models/utils.js";

// Estado (UF) vem como "BR-SP" em destination.shipping_address.state.id do envio; guarda só o
// sufixo, que é o que cabe na coluna (varchar(2), igual ao resto do sistema já usa para UF).
const extrairUF = (siglaEstado: string | undefined): string | null => {
    if (!siglaEstado) return null;
    const partes = siglaEstado.split("-");
    return (partes[partes.length - 1] || "").slice(0, 2).toUpperCase() || null;
};

// Só "paid" é venda paga. O orders_v2 notifica o pedido desde a criação, ainda em etapas do
// checkout ("confirmed", "payment_required", "payment_in_process", "partially_paid") — tratá-las
// como pagas baixava estoque e contava faturamento de pedido que podia nunca ser pago (#55).
// "partially_refunded" continua pago: houve venda, só parte do valor voltou. "invalid" é pedido
// anulado pelo ML, equivalente a cancelado. O resto ("pending_cancel" e as etapas acima) devolve
// null: ainda não há o que registrar.
const STATUS_PEDIDO_PAGO = new Set(["paid", "partially_refunded"]);
const STATUS_PEDIDO_CANCELADO = new Set(["cancelled", "invalid"]);

const statusVendaDoPedido = (pedido: PedidoMercadoLivre): "pago" | "cancelado" | null => {
    if (STATUS_PEDIDO_PAGO.has(pedido.status)) return "pago";
    if (STATUS_PEDIDO_CANCELADO.has(pedido.status)) return "cancelado";
    return null;
};

// nickname é público e quase sempre presente; first_name/last_name dependem do cadastro do
// comprador e podem faltar — nome completo então volta null em vez de string vazia.
const nomeCompradorDoPedido = (pedido: PedidoMercadoLivre): string | null => {
    const nome = [pedido.buyer?.first_name, pedido.buyer?.last_name].filter(Boolean).join(" ").trim();
    return nome || null;
};

// Upsert de uma venda; devolve o id local (existente ou recém-criado), porque INSERT ... ON
// DUPLICATE KEY UPDATE não garante o insertId do MariaDB quando a linha já existia.
const upsertVenda = async (
    pedido: PedidoMercadoLivre,
    status: "pago" | "cancelado",
): Promise<{ idVenda: number; inserida: boolean; status: "pago" | "cancelado" }> => {
    const existente = (await db.query(
        "select id_venda, status_venda from venda where cod_venda = ?",
        [String(pedido.id)],
    )) as { id_venda: number; status_venda: "pago" | "cancelado" }[];

    // Cancelada não volta a "pago": o ML não desfaz cancelamento, mas um pedido estornado (tópico
    // payments) pode continuar "paid" em orders — sem isto a sincronização seguinte reabria a venda
    // e baixava o estoque de novo.
    if (existente[0]?.status_venda === "cancelado") status = "cancelado";

    const nomeComprador = nomeCompradorDoPedido(pedido);
    const apelidoComprador = pedido.buyer?.nickname ?? null;

    if (existente[0]) {
        await db.query(
            `update venda set
                data_venda = ?,
                valor_total_venda = ?,
                status_venda = ?,
                nome_comprador_venda = ?,
                apelido_comprador_venda = ?
             where id_venda = ?`,
            [new Date(pedido.date_created), pedido.total_amount, status, nomeComprador, apelidoComprador, existente[0].id_venda],
        );
        return { idVenda: existente[0].id_venda, inserida: false, status };
    }

    const resultado = await db.query(
        `insert into venda (
            cod_venda, data_venda, valor_total_venda, status_venda,
            nome_comprador_venda, apelido_comprador_venda
         ) values (?, ?, ?, ?, ?, ?)`,
        [String(pedido.id), new Date(pedido.date_created), pedido.total_amount, status, nomeComprador, apelidoComprador],
    );
    return { idVenda: Number(resultado.insertId), inserida: true, status };
};

export type FaltaEstoque = { id_produto: number; nome_produto: string; vendida: number; havia: number };
type AjusteEstoque = { aplicado: boolean; faltas: FaltaEstoque[] };

type ItemDaBaixa = { quantidade_venda_item: number; id_produto: number | null; id_anuncio_item: number | null };

type Conexao = Awaited<ReturnType<typeof db.getConnection>>;

// Troca o guard baixa_estoque_aplicada_venda e ajusta produto/anuncio_item numa única transação.
// Sem ela o guard era gravado antes do loop e cada UPDATE ia numa conexão avulsa do pool: uma falha
// no meio deixava a venda marcada como processada com só parte dos itens ajustados, e nenhuma nova
// tentativa completava o resto (#55). "sinal" é -1 na baixa e +1 na reversão.
//
// Com "conexaoExterna" roda dentro da transação de quem chamou (edição de venda manual, que
// devolve, troca os itens e baixa de novo num passo só) e não abre, confirma nem desfaz nada.
const ajustarEstoqueDaVenda = async (idVenda: number, sinal: 1 | -1, conexaoExterna?: Conexao): Promise<AjusteEstoque> => {
    const faltas: FaltaEstoque[] = [];
    const conn = conexaoExterna ?? (await db.getConnection());
    try {
        if (!conexaoExterna) await conn.beginTransaction();

        const resultado = await conn.query(
            "update venda set baixa_estoque_aplicada_venda = ? where id_venda = ? and baixa_estoque_aplicada_venda = ?",
            [sinal === -1, idVenda, sinal === 1],
        );
        if (Number(resultado.affectedRows) === 0) {
            if (!conexaoExterna) await conn.rollback();
            return { aplicado: false, faltas };
        }

        // Item manual aponta direto para o produto; item do ML chega a ele pelo anúncio (#50).
        const itens = (await conn.query(
            `select vi.quantidade_venda_item, coalesce(vi.id_produto, ai.id_produto) as id_produto, vi.id_anuncio_item
             from venda_item vi
             left join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
             where vi.id_venda = ?`,
            [idVenda],
        )) as ItemDaBaixa[];

        for (const item of itens) {
            const delta = sinal * item.quantidade_venda_item;
            if (item.id_produto) {
                if (sinal === -1) {
                    const [produto] = (await conn.query(
                        "select nome_produto, quantidade_produto from produto where id_produto = ? for update",
                        [item.id_produto],
                    )) as { nome_produto: string; quantidade_produto: number }[];
                    if (produto && produto.quantidade_produto < item.quantidade_venda_item) {
                        faltas.push({
                            id_produto: item.id_produto,
                            nome_produto: produto.nome_produto,
                            vendida: item.quantidade_venda_item,
                            havia: produto.quantidade_produto,
                        });
                    }
                }
                await conn.query(
                    "update produto set quantidade_produto = greatest(0, quantidade_produto + ?) where id_produto = ?",
                    [delta, item.id_produto],
                );
            }
            // Mantém a quantidade exibida no anúncio coerente até a próxima sincronização de
            // anúncios trazer o available_quantity real do ML. Venda manual não tem anúncio e não
            // mexe em nenhum.
            if (item.id_anuncio_item) {
                await conn.query(
                    "update anuncio_item set quantidade_anuncio_item = greatest(0, quantidade_anuncio_item + ?) where id_anuncio_item = ?",
                    [delta, item.id_anuncio_item],
                );
            }
        }

        if (!conexaoExterna) await conn.commit();
        return { aplicado: true, faltas };
    } catch (erro) {
        if (!conexaoExterna) await conn.rollback();
        throw erro;
    } finally {
        if (!conexaoExterna) conn.release();
    }
};

// Aplica a baixa de estoque de uma venda "pago" ainda não processada (#38). Idempotente: o guard
// "baixa_estoque_aplicada_venda = false" no UPDATE garante que rodar o sync de novo sobre o mesmo
// pedido não decrementa o estoque uma segunda vez, mesmo que duas sincronizações rodem em paralelo.
const aplicarBaixaEstoque = (idVenda: number): Promise<AjusteEstoque> => ajustarEstoqueDaVenda(idVenda, -1);

// Devolve ao estoque o que uma venda já baixou (#44, #55). Espelho exato de aplicarBaixaEstoque: o
// guard "baixa_estoque_aplicada_venda = true" torna a reversão idempotente — o mesmo cancelamento
// chegando por orders_v2 e por payments, ou notificado duas vezes (o ML reenvia notificações e não
// garante entrega única), reabastece uma vez só.
export const reverterBaixaEstoque = async (idVenda: number): Promise<boolean> =>
    (await ajustarEstoqueDaVenda(idVenda, 1)).aplicado;

// Busca uma venda local pelo código do pedido no Mercado Livre. Devolve null quando o pedido nunca
// foi sincronizado — caso legítimo, tratado como notificação ignorada pelo webhook.
export const buscarVendaPorCodigo = async (
    codVenda: string,
): Promise<{ id_venda: number; status_venda: string; baixa_estoque_aplicada_venda: number | boolean } | null> => {
    const linhas = (await db.query(
        "select id_venda, status_venda, baixa_estoque_aplicada_venda from venda where cod_venda = ?",
        [codVenda],
    )) as { id_venda: number; status_venda: string; baixa_estoque_aplicada_venda: number | boolean }[];

    return linhas[0] ?? null;
};

// Marca a venda como cancelada. O evento de pagamento chega antes de orders_v2 refletir o
// cancelamento, então o status é corrigido aqui em vez de esperar a próxima notificação de pedido.
export const marcarVendaCancelada = async (idVenda: number): Promise<void> => {
    await db.query("update venda set status_venda = 'cancelado' where id_venda = ?", [idVenda]);
};

// Grava um único pedido (upsert de venda + venda_item) e aplica a baixa de estoque se pago.
// Extraído do loop de sincronizarVendasML para ser reaproveitado pelo webhook de notificações
// (#43): o processamento de "um pedido" é o mesmo, só muda de onde o pedido veio (busca em lote no
// sync manual vs. GET individual disparado por uma notificação orders_v2).
type AnuncioItemDaVenda = { id_anuncio_item: number; id_produto: number | null; custo_produto: number | null };

// O mesmo MLB é gravado em codigo_anuncio_item sob três formatos, conforme o agrupamento que a
// sincronização de anúncios escolheu (ver persistirAnuncio* em services/anuncios.ts): membro de
// família guarda o MLB puro, anúncio avulso guarda "-UNICO" e variação nativa do ML guarda
// "-VAR-{id}". O pedido só traz o MLB (e o variation_id, quando há variação nativa), então a busca
// precisa tentar os três — procurar só pelo MLB puro errava todo anúncio avulso.
const codigosPossiveisDoItem = (itemPedido: { item: { id: string; variation_id?: number | string | null } }) => {
    const codigos = [itemPedido.item.id, `${itemPedido.item.id}-UNICO`];
    if (itemPedido.item.variation_id) codigos.unshift(`${itemPedido.item.id}-VAR-${itemPedido.item.variation_id}`);
    return codigos;
};

const buscarAnuncioItemDaVenda = async (codigos: string[]): Promise<AnuncioItemDaVenda | null> => {
    const placeholders = codigos.map(() => "?").join(", ");
    const linhas = (await db.query(
        `select ai.id_anuncio_item, ai.id_produto, p.custo_produto
         from anuncio_item ai
         left join produto p on p.id_produto = ai.id_produto
         where ai.codigo_anuncio_item in (${placeholders})
         limit 1`,
        codigos,
    )) as AnuncioItemDaVenda[];

    return linhas[0] ?? null;
};

export type ResultadoPedidoVenda = {
    idVenda: number;
    inserida: boolean;
    baixaEstoqueAplicada: boolean;
    // Vendido acima do saldo: a baixa para em zero.
    faltas: FaltaEstoque[];
    estoqueDevolvido: boolean;
    avisos: string[];
};

// O custo do envio vem de outra rota do ML: consulta uma vez por venda, e a sincronização seguinte
// tenta de novo se falhar. Sem ele o lucro fica sem o frete, não errado de outro jeito.
const gravarFreteDaVenda = async (idVenda: number, idEnvio: number) => {
    const [venda] = (await db.query("select frete_venda from venda where id_venda = ?", [idVenda])) as { frete_venda: number | null }[];
    if (venda?.frete_venda != null) return;
    try {
        const frete = await buscarCustoEnvioVendedorML(await obterTokenAcessoMercadoLivre(), idEnvio);
        if (frete !== null) await db.query("update venda set frete_venda = ? where id_venda = ?", [frete, idVenda]);
    } catch (erro) {
        console.error(`Falha ao consultar o frete do envio ${idEnvio}`, erro);
    }
};

// O pedido não traz endereço (order.shipping só tem o id): cidade/UF vêm do envio. Guarda só essas
// duas — rua, número e CEP não servem ao relatório por região e não precisam ser armazenados (LGPD).
// Pedido sem Mercado Envios (ex.: retirada) não tem envio e fica sem região.
export const gravarRegiaoDaVenda = async (idVenda: number, idEnvio: number) => {
    const [venda] = (await db.query("select estado_venda from venda where id_venda = ?", [idVenda])) as { estado_venda: string | null }[];
    if (venda?.estado_venda != null) return;
    try {
        const destino = (await buscarEnvioMercadoLivre(await obterTokenAcessoMercadoLivre(), idEnvio)).destination?.shipping_address;
        // Entrega fora do Brasil vira "EX": a sigla do estado estrangeiro colidiria com uma UF.
        const pais = destino?.country?.id;
        const estado = pais && pais !== "BR" ? "EX" : extrairUF(destino?.state?.id);
        if (estado) await db.query("update venda set estado_venda = ?, cidade_venda = ? where id_venda = ?", [estado, destino?.city?.name ?? null, idVenda]);
    } catch (erro) {
        console.error(`Falha ao consultar a região do envio ${idEnvio}`, erro);
    }
};

// Devolve null quando o pedido ainda não está pago nem cancelado (ver statusVendaDoPedido): nada é
// gravado — nem a venda — para não aparecer no financeiro algo que pode nunca virar venda. Quando
// ele for pago, a notificação seguinte do orders_v2 traz o pedido de novo e aí ele entra.
export const processarPedidoVenda = async (pedido: PedidoMercadoLivre): Promise<ResultadoPedidoVenda | null> => {
    const statusDoPedido = statusVendaDoPedido(pedido);
    if (!statusDoPedido) return null;

    const avisos: string[] = [];
    const { idVenda, inserida, status } = await upsertVenda(pedido, statusDoPedido);

    for (const itemPedido of pedido.order_items ?? []) {
        const codigos = codigosPossiveisDoItem(itemPedido);
        let anuncioItem = await buscarAnuncioItemDaVenda(codigos);

        // Anúncio ainda não conhecido: quase sempre um encerrado, que o /items/search não lista.
        // Importa o anúncio a partir do próprio MLB para a venda ter onde se apoiar, em vez de
        // descartar o item e deixar a venda invisível no financeiro.
        if (!anuncioItem) {
            try {
                if (await importarAnuncioVendidoML(itemPedido.item.id)) {
                    anuncioItem = await buscarAnuncioItemDaVenda(codigos);
                }
            } catch (erro) {
                console.error(`Falha ao importar o anúncio ${itemPedido.item.id} do pedido ${pedido.id}`, erro);
            }
        }

        if (!anuncioItem) {
            avisos.push(
                `Pedido ${pedido.id}: item ${itemPedido.item.id} não está vinculado a nenhum anúncio cadastrado localmente.`,
            );
            continue;
        }

        const custo =
            anuncioItem.custo_produto !== null
                ? Number((anuncioItem.custo_produto * itemPedido.quantity).toFixed(2))
                : null;

        await db.query(
            `insert into venda_item (id_venda, id_anuncio_item, quantidade_venda_item, valor_venda_item, custo_venda_item, tarifa_venda_item)
             values (?, ?, ?, ?, ?, ?)
             on duplicate key update
                quantidade_venda_item = values(quantidade_venda_item),
                valor_venda_item = values(valor_venda_item),
                tarifa_venda_item = coalesce(values(tarifa_venda_item), tarifa_venda_item),
                -- Custo já gravado é o da época da venda (ou o estimado no Financeiro): reprocessar
                -- o pedido só preenche o que ainda está vazio.
                custo_venda_item = coalesce(custo_venda_item, values(custo_venda_item))`,
            [
                idVenda,
                anuncioItem.id_anuncio_item,
                itemPedido.quantity,
                itemPedido.unit_price,
                custo,
                typeof itemPedido.sale_fee === "number" ? Number((itemPedido.sale_fee * itemPedido.quantity).toFixed(2)) : null,
            ],
        );
    }

    if (pedido.shipping?.id) await gravarRegiaoDaVenda(idVenda, pedido.shipping.id);
    if (status === "pago" && pedido.shipping?.id) await gravarFreteDaVenda(idVenda, pedido.shipping.id);

    // Cancelamento devolve o que a venda tinha baixado: o tópico payments só cobre estorno de
    // pagamento, e um pedido cancelado sem estorno (ex.: cancelado pelo vendedor) só chega por aqui.
    const baixa = status === "pago" ? await aplicarBaixaEstoque(idVenda) : { aplicado: false, faltas: [] };
    const estoqueDevolvido = status === "cancelado" ? await reverterBaixaEstoque(idVenda) : false;

    return { idVenda, inserida, baixaEstoqueAplicada: baixa.aplicado, faltas: baixa.faltas, estoqueDevolvido, avisos };
};

// Busca pedidos pago/cancelado no ML, grava em venda/venda_item e baixa o estoque das vendas pagas
// ainda não processadas. Cobre as issues #23 (sincronização/visualização) e #38 (baixa de estoque).
export const sincronizarVendasML = async (
    onProgresso?: (feito: number, total: number) => void,
): Promise<ResultadoSincronizacaoVendas> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const configuracao = await buscarConfiguracaoMercadoLivre();
    const idUsuario = configuracao?.id_usuario_token_mercado_livre;

    if (!idUsuario) {
        throw { status: 400, message: "Conecte o Mercado Livre pelo OAuth em Configurações" } as ErroController;
    }

    const [pagos, cancelados] = await Promise.all([
        buscarPedidosMercadoLivre(accessToken, idUsuario, "paid"),
        buscarPedidosMercadoLivre(accessToken, idUsuario, "cancelled"),
    ]);
    const pedidos = [...pagos, ...cancelados];

    const resultado: ResultadoSincronizacaoVendas = {
        pedidos_encontrados: pedidos.length,
        vendas_inseridas: 0,
        vendas_atualizadas: 0,
        baixas_estoque_aplicadas: 0,
        avisos: [],
    };

    onProgresso?.(0, pedidos.length);
    for (const [i, pedido] of pedidos.entries()) {
        const processado = await processarPedidoVenda(pedido);
        onProgresso?.(i + 1, pedidos.length);
        if (!processado) continue;
        const { inserida, baixaEstoqueAplicada, avisos } = processado;
        if (inserida) resultado.vendas_inseridas++;
        else resultado.vendas_atualizadas++;
        if (baixaEstoqueAplicada) resultado.baixas_estoque_aplicadas++;
        resultado.avisos.push(...avisos);
    }

    return resultado;
};

// Colunas usadas tanto em listarVendas quanto em buscarVendaDetalhe — mantidas num único lugar
// para as duas nunca divergirem no formato de linha que devolvem.
const SELECT_VENDA_ITENS = `
    select
        v.id_venda, v.cod_venda, v.estado_venda, v.cidade_venda, v.data_venda,
        v.valor_total_venda, v.status_venda, v.baixa_estoque_aplicada_venda,
        v.nome_comprador_venda, v.apelido_comprador_venda, v.origem_venda, v.canal_venda,
        vi.id_venda_item, vi.id_anuncio_item, vi.quantidade_venda_item, vi.valor_venda_item, vi.custo_venda_item,
        ai.codigo_anuncio_item, coalesce(vi.id_produto, ai.id_produto) as id_produto,
        a.id_anuncio, a.codigo_anuncio, a.titulo_anuncio,
        p.nome_produto, p.sku_produto
    from venda v
    join venda_item vi on vi.id_venda = v.id_venda
    left join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
    left join anuncio a on a.id_anuncio = ai.id_anuncio
    left join produto p on p.id_produto = coalesce(vi.id_produto, ai.id_produto)
`;

type LinhaVenda = Venda & VendaItemDetalhe;

const agruparLinhasEmVendas = (linhas: LinhaVenda[]): VendaDetalhe[] => {
    const vendas = new Map<number, VendaDetalhe>();

    for (const linha of linhas) {
        if (!vendas.has(linha.id_venda)) {
            vendas.set(linha.id_venda, {
                id_venda: linha.id_venda,
                cod_venda: linha.cod_venda,
                estado_venda: linha.estado_venda,
                cidade_venda: linha.cidade_venda,
                data_venda: linha.data_venda,
                valor_total_venda: linha.valor_total_venda,
                status_venda: linha.status_venda,
                baixa_estoque_aplicada_venda: linha.baixa_estoque_aplicada_venda,
                nome_comprador_venda: linha.nome_comprador_venda,
                apelido_comprador_venda: linha.apelido_comprador_venda,
                origem_venda: linha.origem_venda,
                canal_venda: linha.canal_venda,
                itens: [],
            });
        }

        vendas.get(linha.id_venda)!.itens.push({
            id_venda_item: linha.id_venda_item,
            id_anuncio_item: linha.id_anuncio_item,
            codigo_anuncio_item: linha.codigo_anuncio_item,
            id_anuncio: linha.id_anuncio,
            codigo_anuncio: linha.codigo_anuncio,
            titulo_anuncio: linha.titulo_anuncio,
            id_produto: linha.id_produto,
            nome_produto: linha.nome_produto,
            sku_produto: linha.sku_produto,
            quantidade_venda_item: linha.quantidade_venda_item,
            valor_venda_item: linha.valor_venda_item,
            custo_venda_item: linha.custo_venda_item,
        });
    }

    return [...vendas.values()];
};

const CONDICOES_FILTRO = (filtros: FiltroVendas) => {
    const condicoes: string[] = [];
    const parametros: (string | number)[] = [];

    filtrarPeriodo("v.data_venda", filtros, condicoes, parametros);
    if (filtros.status) {
        condicoes.push("v.status_venda = ?");
        parametros.push(filtros.status);
    }
    if (filtros.id_anuncio) {
        condicoes.push("a.id_anuncio = ?");
        parametros.push(filtros.id_anuncio);
    }
    if (filtros.id_produto) {
        condicoes.push("coalesce(vi.id_produto, ai.id_produto) = ?");
        parametros.push(filtros.id_produto);
    }
    if (filtros.origem) {
        condicoes.push("v.origem_venda = ?");
        parametros.push(filtros.origem);
    }
    if (filtros.id_familia) {
        condicoes.push("p.id_familia = ?");
        parametros.push(filtros.id_familia);
    }
    if (filtros.busca?.trim()) {
        const termo = termoLike(filtros.busca.trim());
        const colunas = ["v.cod_venda", "p.nome_produto", "p.sku_produto", "ai.codigo_anuncio_item", "a.titulo_anuncio", "v.canal_venda"];
        if (!filtros.buscaSemComprador) colunas.push("v.nome_comprador_venda");
        condicoes.push(`(${colunas.map((c) => `${c} like ?`).join(" or ")})`);
        parametros.push(...colunas.map(() => termo));
    }

    return { where: condicoes.length ? `where ${condicoes.join(" and ")}` : "", parametros };
};

// Lista vendas para consulta (tela /vendas e a lista de "vendas usadas no cálculo" do /financeiro).
// Uma linha por venda_item, já com o vínculo até anúncio e produto — é o formato que as duas telas
// consomem, e agrupar por venda de novo no front seria refazer o join que o banco já fez.
export const listarVendas = async (filtros: FiltroVendas): Promise<VendaDetalhe[]> => {
    const { where, parametros } = CONDICOES_FILTRO(filtros);

    const linhas = (await db.query(
        `${SELECT_VENDA_ITENS} ${where} order by v.data_venda desc, v.id_venda desc`,
        parametros,
    )) as LinhaVenda[];

    return agruparLinhasEmVendas(linhas);
};

export const buscarVendaDetalhe = async (id: number | string): Promise<VendaDetalhe> => {
    const linhas = (await db.query(
        `${SELECT_VENDA_ITENS} where v.id_venda = ?`,
        [id],
    )) as LinhaVenda[];

    if (!linhas[0]) {
        throw { status: 404, message: "Venda não encontrada" } as ErroController;
    }

    return agruparLinhasEmVendas(linhas)[0];
};

// ======================= VENDA MANUAL (#50) =======================
// Venda feita fora do ML (loja física, WhatsApp...). Usa o mesmo caminho de estoque da venda do ML
// (ajustarEstoqueDaVenda) e o mesmo custo (custo_produto × quantidade), mas não toca em anúncio nem
// vai ao ML. Só ela pode ser editada, cancelada ou excluída por aqui — venda do ML é só leitura.

type ItemManualValidado = { id_produto: number; quantidade: number; valor: number };

const LIMITE_CANAL = 60;

const textoOpcional = (valor: unknown, limite: number): string | null => {
    if (typeof valor !== "string") return null;
    const limpo = valor.trim();
    return limpo ? limpo.slice(0, limite) : null;
};

// "AAAA-MM-DDTHH:mm" (input datetime-local) ou "AAAA-MM-DD" → "AAAA-MM-DD HH:mm:00". Gravado como
// texto, sem passar por Date, para a hora escolhida não ser deslocada pelo fuso do servidor.
const normalizarDataVenda = (valor: unknown): string => {
    const texto = typeof valor === "string" ? valor.trim() : "";
    const partes = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(texto);
    if (!partes || Number.isNaN(Date.parse(partes[1]))) {
        throw { status: 400, message: "Informe a data da venda" } as ErroController;
    }
    return `${partes[1]} ${partes[2] ?? "12:00"}:00`;
};

const validarVendaManual = (dados: DadosVendaManual) => {
    const dataVenda = normalizarDataVenda(dados?.data_venda);

    if (!Array.isArray(dados.itens) || dados.itens.length === 0) {
        throw { status: 400, message: "Adicione ao menos um produto à venda" } as ErroController;
    }

    const itens: ItemManualValidado[] = dados.itens.map((item) => ({
        id_produto: Number(item?.id_produto),
        quantidade: Number(item?.quantidade_venda_item),
        valor: Number(item?.valor_venda_item),
    }));

    for (const item of itens) {
        if (!Number.isInteger(item.id_produto) || item.id_produto <= 0) {
            throw { status: 400, message: "Escolha o produto de todos os itens" } as ErroController;
        }
        if (!Number.isInteger(item.quantidade) || item.quantidade <= 0) {
            throw { status: 400, message: "A quantidade de cada item deve ser um número inteiro maior que zero" } as ErroController;
        }
        if (!Number.isFinite(item.valor) || item.valor < 0) {
            throw { status: 400, message: "Informe um valor unitário válido para cada item" } as ErroController;
        }
        item.valor = Number(item.valor.toFixed(2));
    }

    // Mesmo produto em duas linhas é engano de digitação, e o banco também não aceitaria
    // (uk_venda_item_venda_produto): pede para somar numa linha só.
    if (new Set(itens.map((i) => i.id_produto)).size !== itens.length) {
        throw { status: 400, message: "O mesmo produto aparece em mais de uma linha; junte as quantidades numa só" } as ErroController;
    }

    const estado = textoOpcional(dados.estado_venda, 2)?.toUpperCase() ?? null;
    if (estado && !/^[A-Z]{2}$/.test(estado)) {
        throw { status: 400, message: "UF deve ter duas letras" } as ErroController;
    }

    return {
        dataVenda,
        itens,
        nomeComprador: textoOpcional(dados.nome_comprador_venda, 150),
        cidade: textoOpcional(dados.cidade_venda, 100),
        estado,
        canal: textoOpcional(dados.canal_venda, LIMITE_CANAL),
        valorTotal: Number(itens.reduce((soma, i) => soma + i.valor * i.quantidade, 0).toFixed(2)),
    };
};

// Trava os produtos da venda e confere o estoque dentro da transação — "for update" para duas
// vendas simultâneas do último item não passarem as duas pela checagem. "devolvidoPorProduto" é o
// que esta mesma venda já tinha baixado (edição), que volta a estar disponível para ela.
const conferirEstoqueManual = async (
    conn: Conexao,
    itens: ItemManualValidado[],
    devolvidoPorProduto: Map<number, number>,
) => {
    const produtos = (await conn.query(
        `select id_produto, nome_produto, quantidade_produto, custo_produto
         from produto where id_produto in (?) for update`,
        [itens.map((i) => i.id_produto)],
    )) as { id_produto: number; nome_produto: string; quantidade_produto: number; custo_produto: number | null }[];

    const porId = new Map(produtos.map((p) => [Number(p.id_produto), p]));
    const semEstoque: string[] = [];

    for (const item of itens) {
        const produto = porId.get(item.id_produto);
        if (!produto) {
            throw { status: 404, message: `Produto #${item.id_produto} não encontrado` } as ErroController;
        }
        const disponivel = Number(produto.quantidade_produto) + (devolvidoPorProduto.get(item.id_produto) ?? 0);
        if (item.quantidade > disponivel) semEstoque.push(`${produto.nome_produto} (disponível: ${disponivel})`);
    }

    if (semEstoque.length > 0) {
        throw { status: 409, message: `Quantidade acima do estoque: ${semEstoque.join(", ")}` } as ErroController;
    }

    return porId;
};

const inserirItensManuais = async (
    conn: Conexao,
    idVenda: number,
    itens: ItemManualValidado[],
    produtos: Map<number, { custo_produto: number | null }>,
    custoUnitarioAnterior: Map<number, number>,
) => {
    for (const item of itens) {
        // Produto que já estava na venda mantém o custo unitário da época; produto novo na venda
        // entra com o custo atual. Recalcular tudo na edição trocaria o custo de uma venda antiga
        // pela média ponderada de hoje.
        const custoAtual = produtos.get(item.id_produto)?.custo_produto;
        const unitario = custoUnitarioAnterior.get(item.id_produto) ?? (custoAtual === null || custoAtual === undefined ? null : Number(custoAtual));
        await conn.query(
            `insert into venda_item (id_venda, id_produto, quantidade_venda_item, valor_venda_item, custo_venda_item)
             values (?, ?, ?, ?, ?)`,
            [idVenda, item.id_produto, item.quantidade, item.valor, unitario === null ? null : Number((unitario * item.quantidade).toFixed(2))],
        );
    }
};

const emTransacao = async <T>(trabalho: (conn: Conexao) => Promise<T>): Promise<T> => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const resultado = await trabalho(conn);
        await conn.commit();
        return resultado;
    } catch (erro) {
        await conn.rollback();
        throw erro;
    } finally {
        conn.release();
    }
};

// Trava a venda e garante que é manual — venda do ML continua só leitura.
const travarVendaManual = async (conn: Conexao, idVenda: number) => {
    const [venda] = (await conn.query(
        "select id_venda, origem_venda, status_venda, baixa_estoque_aplicada_venda from venda where id_venda = ? for update",
        [idVenda],
    )) as { id_venda: number; origem_venda: string; status_venda: string; baixa_estoque_aplicada_venda: number | boolean }[];

    if (!venda) throw { status: 404, message: "Venda não encontrada" } as ErroController;
    if (venda.origem_venda !== "manual") {
        throw { status: 403, message: "Venda do Mercado Livre não pode ser alterada por aqui" } as ErroController;
    }
    return venda;
};

const gerarCodigoVendaManual = (dataVenda: string) =>
    `MANUAL-${dataVenda.slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;

export const registrarVendaManual = async (dados: DadosVendaManual): Promise<VendaDetalhe> => {
    const venda = validarVendaManual(dados);

    const idVenda = await emTransacao(async (conn) => {
        const produtos = await conferirEstoqueManual(conn, venda.itens, new Map());

        const resultado = await conn.query(
            `insert into venda (
                cod_venda, estado_venda, cidade_venda, data_venda, valor_total_venda, status_venda,
                nome_comprador_venda, origem_venda, canal_venda
             ) values (?, ?, ?, ?, ?, 'pago', ?, 'manual', ?)`,
            [gerarCodigoVendaManual(venda.dataVenda), venda.estado, venda.cidade, venda.dataVenda, venda.valorTotal, venda.nomeComprador, venda.canal],
        );
        const id = Number(resultado.insertId);

        await inserirItensManuais(conn, id, venda.itens, produtos, new Map());
        await ajustarEstoqueDaVenda(id, -1, conn);
        return id;
    });

    await limitarEstoqueAnunciadoAoProduto(venda.itens.map((i) => i.id_produto));
    return buscarVendaDetalhe(idVenda);
};

export const editarVendaManual = async (idVenda: number, dados: DadosVendaManual): Promise<VendaDetalhe> => {
    const venda = validarVendaManual(dados);

    await emTransacao(async (conn) => {
        const atual = await travarVendaManual(conn, idVenda);
        if (atual.status_venda !== "pago") {
            throw { status: 409, message: "Venda cancelada não pode ser editada" } as ErroController;
        }

        const itensAtuais = (await conn.query(
            "select id_produto, quantidade_venda_item, custo_venda_item from venda_item where id_venda = ?",
            [idVenda],
        )) as { id_produto: number; quantidade_venda_item: number; custo_venda_item: number | null }[];

        const devolvido = new Map<number, number>();
        const custoAnterior = new Map<number, number>();
        for (const item of itensAtuais) {
            if (atual.baixa_estoque_aplicada_venda) devolvido.set(Number(item.id_produto), item.quantidade_venda_item);
            if (item.custo_venda_item !== null) {
                custoAnterior.set(Number(item.id_produto), Number(item.custo_venda_item) / item.quantidade_venda_item);
            }
        }

        const produtos = await conferirEstoqueManual(conn, venda.itens, devolvido);

        // Devolve o que estava baixado, troca os itens e baixa de novo: mais simples e à prova de
        // erro do que calcular a diferença produto a produto, e a transação torna isso atômico.
        await ajustarEstoqueDaVenda(idVenda, 1, conn);
        await conn.query("delete from venda_item where id_venda = ?", [idVenda]);
        await inserirItensManuais(conn, idVenda, venda.itens, produtos, custoAnterior);
        await conn.query(
            `update venda set
                estado_venda = ?, cidade_venda = ?, data_venda = ?, valor_total_venda = ?,
                nome_comprador_venda = ?, canal_venda = ?
             where id_venda = ?`,
            [venda.estado, venda.cidade, venda.dataVenda, venda.valorTotal, venda.nomeComprador, venda.canal, idVenda],
        );
        await ajustarEstoqueDaVenda(idVenda, -1, conn);
    });

    await limitarEstoqueAnunciadoAoProduto(venda.itens.map((i) => i.id_produto));
    return buscarVendaDetalhe(idVenda);
};

// Cancelar mantém a venda no histórico (fora do faturamento, como a do ML cancelada) e devolve o
// estoque, como o estorno do #44.
export const cancelarVendaManual = async (idVenda: number): Promise<VendaDetalhe> => {
    await emTransacao(async (conn) => {
        const atual = await travarVendaManual(conn, idVenda);
        if (atual.status_venda === "cancelado") return;
        await conn.query("update venda set status_venda = 'cancelado' where id_venda = ?", [idVenda]);
        await ajustarEstoqueDaVenda(idVenda, 1, conn);
    });
    return buscarVendaDetalhe(idVenda);
};

// Excluir apaga de vez (venda registrada por engano) e devolve o estoque se ele ainda estava baixado.
export const excluirVendaManual = async (idVenda: number): Promise<void> => {
    await emTransacao(async (conn) => {
        await travarVendaManual(conn, idVenda);
        await ajustarEstoqueDaVenda(idVenda, 1, conn);
        await conn.query("delete from venda where id_venda = ?", [idVenda]);
    });
};

// ======================= NOTA FISCAL E ETIQUETA (#45) =======================
// Os dois documentos vêm do ML sob demanda, sem cópia local. A nota é a que o Faturador emitiu
// (/users/{id}/invoices/orders/{pedido}); a etiqueta é a do Mercado Envios para o envio do pedido.

export type DisponibilidadeDocumento = { disponivel: boolean; motivo: string | null };
export type DocumentosVenda = {
    nota_fiscal: DisponibilidadeDocumento & { pode_emitir: boolean };
    etiqueta: DisponibilidadeDocumento;
};

const contextoVendaML = async (idVenda: number) => {
    const [venda] = (await db.query("select cod_venda, origem_venda from venda where id_venda = ?", [idVenda])) as {
        cod_venda: string;
        origem_venda: string;
    }[];
    if (!venda) throw { status: 404, message: "Venda não encontrada" } as ErroController;
    if (venda.origem_venda !== "mercado_livre") {
        throw { status: 400, message: "Venda manual não tem nota fiscal nem etiqueta do Mercado Livre" } as ErroController;
    }

    const accessToken = await obterTokenAcessoMercadoLivre();
    const idUsuario = (await buscarConfiguracaoMercadoLivre())?.id_usuario_token_mercado_livre;
    if (!idUsuario) throw { status: 400, message: "Conecte o Mercado Livre pelo OAuth em Configurações" } as ErroController;

    return { codVenda: venda.cod_venda, accessToken, idUsuario };
};

const situacaoNotaFiscal = (nota: Awaited<ReturnType<typeof buscarNotaFiscalPedidoMercadoLivre>>): DisponibilidadeDocumento => {
    if (!nota) return { disponivel: false, motivo: "A nota fiscal ainda não foi emitida pelo Faturador do Mercado Livre." };
    if (nota.status !== "authorized") return { disponivel: false, motivo: `Nota fiscal com status "${nota.status}" no Faturador.` };
    if (!nota.attributes?.danfe_location) return { disponivel: false, motivo: "O Mercado Livre não informou o PDF desta nota." };
    return { disponivel: true, motivo: null };
};

const MOTIVO_STATUS_ENVIO: Record<string, string> = {
    pending: "O envio ainda está pendente no Mercado Livre; a etiqueta é liberada quando ficar pronto para despacho.",
    handling: "O Mercado Livre ainda está preparando o envio; a etiqueta é liberada quando ficar pronto para despacho.",
    shipped: "O pedido já foi despachado; a etiqueta não está mais disponível.",
    delivered: "O pedido já foi entregue; a etiqueta não está mais disponível.",
    not_delivered: "O envio foi encerrado sem entrega; a etiqueta não está mais disponível.",
    cancelled: "O envio foi cancelado.",
};

const situacaoEtiqueta = (envio: Awaited<ReturnType<typeof buscarEnvioMercadoLivre>> | null): DisponibilidadeDocumento => {
    if (!envio) return { disponivel: false, motivo: "Este pedido não tem envio pelo Mercado Envios." };
    const tipo = envio.logistic?.type;
    // Flex está fora do escopo (a loja não usa); Full é despachado pelo próprio ML.
    if (tipo === "self_service") return { disponivel: false, motivo: "Envio Flex não usa etiqueta do Mercado Livre." };
    if (tipo === "fulfillment") return { disponivel: false, motivo: "Envio pelo Full: quem despacha e etiqueta é o Mercado Livre." };
    if (envio.status === "ready_to_ship") return { disponivel: true, motivo: null };
    return { disponivel: false, motivo: MOTIVO_STATUS_ENVIO[envio.status] ?? `Envio com status "${envio.status}" no Mercado Livre.` };
};

// Emissão manual só sem nota nenhuma (a recusada se resolve no painel do ML), com o pedido pago e
// fora do Full, cuja nota o próprio ML emite. O Faturador recusa (erro 10502) enquanto o envio não
// está pronto para despacho.
const STATUS_ENVIO_COM_NOTA = new Set(["ready_to_ship", "shipped", "delivered"]);

export const podeEmitirNota = (
    nota: unknown,
    pedido: Pick<PedidoMercadoLivre, "status">,
    envio: Pick<EnvioMercadoLivre, "status" | "logistic"> | null,
): boolean =>
    !nota &&
    pedido.status === "paid" &&
    (!envio || STATUS_ENVIO_COM_NOTA.has(envio.status)) &&
    envio?.logistic?.type !== "fulfillment";

const aguardandoDespacho = (nota: unknown, envio: Pick<EnvioMercadoLivre, "status"> | null): boolean =>
    !nota && (envio?.status === "pending" || envio?.status === "handling");

const motivoNotaRetida = (envio: EnvioMercadoLivre): string => {
    const dia = diaLiberacaoEnvio(envio);
    if (!dia) return "A nota é liberada quando o envio ficar pronto para despacho no Mercado Livre.";
    const [, mes, diaDoMes] = dia.split("-");
    return `O Mercado Livre libera a nota a partir de ${diaDoMes}/${mes}.`;
};

const buscarEnvioDoPedido = async (accessToken: string, pedido: PedidoMercadoLivre) =>
    pedido.shipping?.id ? buscarEnvioMercadoLivre(accessToken, pedido.shipping.id) : null;

// Só consulta — não baixa nada (baixar a etiqueta a marcaria como impressa no ML).
export const consultarDocumentosVenda = async (idVenda: number): Promise<DocumentosVenda> => {
    const { codVenda, accessToken, idUsuario } = await contextoVendaML(idVenda);
    const { nota, pedido, envio } = await comCacheML(accessToken, `documentos:${codVenda}`, 30 * SEGUNDO, async () => {
        const [notaLida, pedidoLido] = await Promise.all([
            buscarNotaFiscalPedidoMercadoLivre(accessToken, idUsuario, codVenda),
            buscarPedidoMercadoLivrePorId(accessToken, codVenda),
        ]);
        return { nota: notaLida, pedido: pedidoLido, envio: await buscarEnvioDoPedido(accessToken, pedidoLido) };
    });
    return {
        nota_fiscal: {
            ...situacaoNotaFiscal(nota),
            ...(aguardandoDespacho(nota, envio)
                ? { motivo: motivoNotaRetida(envio!) }
                : {}),
            pode_emitir: podeEmitirNota(nota, pedido, envio),
        },
        etiqueta: situacaoEtiqueta(envio),
    };
};

// Entre o pedido de emissão e a nota aparecer na consulta o ML ainda responde 404: sem esta trava,
// um segundo clique pediria a mesma nota de novo.
// shortcut: trava em memória, vale para um processo só; com mais de um backend, levar ao banco.
const ESPERA_REEMISSAO_MS = 5 * 60 * 1000;
const emissoesPedidas = new Map<string, number>();

export const emitirNotaFiscalVenda = async (idVenda: number): Promise<void> => {
    const { codVenda, accessToken, idUsuario } = await contextoVendaML(idVenda);
    const [nota, pedido] = await Promise.all([
        buscarNotaFiscalPedidoMercadoLivre(accessToken, idUsuario, codVenda),
        buscarPedidoMercadoLivrePorId(accessToken, codVenda),
    ]);
    const envio = await buscarEnvioDoPedido(accessToken, pedido);
    if (!podeEmitirNota(nota, pedido, envio)) {
        throw { status: 409, message: "Este pedido não permite emitir a nota agora." } as ErroController;
    }

    const pedidos = pedido.pack_id ? await buscarPedidosDoCarrinhoML(accessToken, pedido.pack_id) : [pedido.id];
    // Nota parcial do carrinho seria pior que nenhuma.
    if (!pedidos.includes(pedido.id)) {
        throw { status: 502, message: "O Mercado Livre não informou os pedidos do carrinho." } as ErroController;
    }
    const chave = String(pedido.pack_id ?? pedido.id);

    if (Date.now() - (emissoesPedidas.get(chave) ?? 0) < ESPERA_REEMISSAO_MS) {
        throw { status: 409, message: "A emissão já foi pedida. Aguarde alguns minutos." } as ErroController;
    }
    emissoesPedidas.set(chave, Date.now());
    try {
        await emitirNotaFiscalMercadoLivre(accessToken, idUsuario, pedidos);
    } catch (error) {
        // Só libera quando o ML recusou (4xx): sem resposta ou com 5xx, a nota pode ter sido pedida.
        const status = (error as ErroController).status ?? 500;
        if (status >= 400 && status < 500) emissoesPedidas.delete(chave);
        throw error;
    } finally {
        esquecerCacheML("documentos:");
    }
};

export const baixarNotaFiscalVenda = async (idVenda: number): Promise<{ pdf: Buffer; nome: string }> => {
    const { codVenda, accessToken, idUsuario } = await contextoVendaML(idVenda);
    const nota = await buscarNotaFiscalPedidoMercadoLivre(accessToken, idUsuario, codVenda);
    const situacao = situacaoNotaFiscal(nota);
    if (!situacao.disponivel) throw { status: 404, message: situacao.motivo } as ErroController;

    const pdf = await baixarArquivoMercadoLivre(accessToken, nota!.attributes!.danfe_location!);
    return { pdf, nome: `nota-fiscal-${nota!.invoice_number ?? codVenda}.pdf` };
};

export const baixarEtiquetaVenda = async (idVenda: number): Promise<{ pdf: Buffer; nome: string }> => {
    const { codVenda, accessToken } = await contextoVendaML(idVenda);
    const envio = await buscarEnvioDoPedido(accessToken, await buscarPedidoMercadoLivrePorId(accessToken, codVenda));
    const situacao = situacaoEtiqueta(envio);
    if (!situacao.disponivel) throw { status: 404, message: situacao.motivo } as ErroController;

    return { pdf: await baixarEtiquetaMercadoLivre(accessToken, envio!.id), nome: `etiqueta-${codVenda}.pdf` };
};

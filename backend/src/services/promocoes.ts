import { db } from "../utils/banco.js";
import {
    aplicarPromocaoItemMercadoLivre,
    buscarCampanhasMercadoLivre,
    buscarConfiguracaoMercadoLivre,
    buscarItemNaCampanhaMercadoLivre,
    buscarItensCampanhaMercadoLivre,
    buscarPromocoesItemMercadoLivre,
    obterTokenAcessoMercadoLivre,
    removerPromocaoItemMercadoLivre,
} from "../utils/mercadoLivre.js";
import { buscarIdAnuncioPorCodigoItemML } from "./anuncios.js";
import { EstoquePromocaoMercadoLivre, PromocaoItemMercadoLivre } from "../models/mercadoLivre.js";
import {
    AdesaoCampanha,
    CampanhaPromocao,
    DescontoProprio,
    ItemAnuncioPromocao,
    ItemCampanhaPromocao,
    PromocaoLocal,
    StatusPromocao,
} from "../models/promocoes.js";

// Campanhas e promoções do Mercado Livre (#51). O ML é a fonte de verdade: promocao_anuncio guarda
// só o retrato de cada item, regravado inteiro a cada consulta, para a listagem de anúncios saber
// sem ir ao ML quem está em promoção. Regras da API na seção 16 da referência do ML.

const TIPO_DESCONTO_PROPRIO = "PRICE_DISCOUNT";
const TIPO_OFERTA_RELAMPAGO = "LIGHTNING";

// Do ML para o enum local. "finished" e afins não entram: promoção encerrada não muda preço nem
// margem, e o histórico de venda já fica em venda_item.
const STATUS_ML: Record<string, StatusPromocao> = {
    candidate: "candidato",
    pending: "programado",
    started: "ativo",
};

// O MLB de um anuncio_item: o próprio código (membro de família) ou o prefixo dele ("MLB...-UNICO",
// "MLB...-VAR-..."). Rascunho nunca publicado não tem MLB e fica de fora.
export const codigoMLBDoItem = (codigoAnuncioItem: string): string | null =>
    codigoAnuncioItem.match(/^MLB\d+/i)?.[0]?.toUpperCase() ?? null;

const paraData = (valor: string | null | undefined): Date | null => {
    if (!valor) return null;
    const data = new Date(valor);
    return Number.isNaN(data.getTime()) ? null : data;
};

const precoOuNulo = (valor: number | null | undefined): number | null =>
    typeof valor === "number" && valor > 0 ? valor : null;

const inteiroOuNulo = (valor: unknown): number | null =>
    typeof valor === "number" && Number.isFinite(valor) && valor >= 0 ? Math.floor(valor) : null;

// O "stock" da oferta relâmpago chega em dois formatos: a faixa { min, max } no convite e, depois
// da adesão, às vezes só o número reservado. Lido dos dois jeitos para não depender de qual veio.
const lerEstoquePromocao = (estoque: EstoquePromocaoMercadoLivre | undefined) => {
    if (typeof estoque === "number") return { minimo: null, maximo: null, reservado: inteiroOuNulo(estoque) };
    if (estoque && typeof estoque === "object") {
        return { minimo: inteiroOuNulo(estoque.min), maximo: inteiroOuNulo(estoque.max), reservado: null };
    }
    return { minimo: null, maximo: null, reservado: null };
};

// ======================= SINCRONIZAÇÃO =======================

// Regrava as promoções de UM item do ML. Apagar e inserir na mesma transação, em vez de upsert: uma
// promoção que sumiu da resposta (o ML derrubou o desconto porque o preço subiu, o convite expirou)
// tem de sumir daqui também.
export const sincronizarPromocoesItem = async (accessToken: string, codigoItemML: string): Promise<number> => {
    const idAnuncio = await buscarIdAnuncioPorCodigoItemML(codigoItemML);
    if (!idAnuncio) return 0;

    const promocoes = await buscarPromocoesItemMercadoLivre(accessToken, codigoItemML);
    const validas = promocoes.filter((p) => STATUS_ML[p.status] && p.type);

    const conexao = await db.getConnection();
    try {
        await conexao.beginTransaction();
        await conexao.query(`delete from promocao_anuncio where codigo_item_ml = ?`, [codigoItemML]);

        for (const p of validas) {
            await conexao.query(
                `insert into promocao_anuncio (
                    id_anuncio, codigo_item_ml, tipo_promocao_anuncio, codigo_promocao_ml,
                    nome_promocao_anuncio, status_promocao_anuncio, preco_original_promocao_anuncio,
                    preco_promocao_anuncio, preco_minimo_promocao_anuncio, preco_maximo_promocao_anuncio,
                    preco_sugerido_promocao_anuncio, codigo_oferta_ml, inicio_promocao_anuncio,
                    fim_promocao_anuncio
                ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                on duplicate key update id_promocao_anuncio = id_promocao_anuncio`,
                [
                    idAnuncio,
                    codigoItemML,
                    p.type,
                    codigoPromocaoML(p),
                    p.name ?? null,
                    STATUS_ML[p.status],
                    precoOuNulo(p.original_price),
                    // Candidato vem com price 0: ainda não há preço promocional, só a faixa aceita.
                    p.status === "candidate" ? null : precoOuNulo(p.price),
                    precoOuNulo(p.min_discounted_price),
                    precoOuNulo(p.max_discounted_price),
                    precoOuNulo(p.suggested_discounted_price),
                    p.offer_id ?? null,
                    paraData(p.start_date),
                    paraData(p.finish_date),
                ],
            );
        }

        await conexao.commit();
    } catch (error) {
        await conexao.rollback();
        throw error;
    } finally {
        conexao.release();
    }

    return validas.length;
};

// O desconto próprio não pertence a campanha: guardado com código vazio, que é o que o identifica
// na chave única. O ML às vezes devolve um id para ele, que não serve para nada aqui.
const codigoPromocaoML = (p: PromocaoItemMercadoLivre): string =>
    p.type === TIPO_DESCONTO_PROPRIO ? "" : String(p.id ?? p.ref_id ?? "");

const codigosMLBDoAnuncio = async (idAnuncio: number): Promise<string[]> => {
    const linhas = (await db.query(
        `select codigo_anuncio_item from anuncio_item where id_anuncio = ?`,
        [idAnuncio],
    )) as { codigo_anuncio_item: string }[];
    return [...new Set(linhas.map((l) => codigoMLBDoItem(l.codigo_anuncio_item)).filter((c): c is string => !!c))];
};

export const sincronizarPromocoesAnuncio = async (idAnuncio: number): Promise<void> => {
    const codigos = await codigosMLBDoAnuncio(idAnuncio);
    if (codigos.length === 0) return;
    const accessToken = await obterTokenAcessoMercadoLivre();
    for (const codigo of codigos) await sincronizarPromocoesItem(accessToken, codigo);
};

// Varredura da conta: uma chamada por MLB ativo ou pausado, poucas de cada vez para não estourar o
// limite de taxa do ML. Roda depois de conectar a conta e, no máximo a cada INTERVALO, quando a
// tela de campanhas é aberta — entre uma e outra quem mantém em dia são as notificações.
const PARALELISMO_VARREDURA = 4;
const INTERVALO_VARREDURA_MS = 15 * 60 * 1000;
let ultimaVarredura = 0;
let varreduraEmAndamento: Promise<void> | null = null;

export const sincronizarPromocoesConta = (): Promise<void> => {
    if (varreduraEmAndamento) return varreduraEmAndamento;

    varreduraEmAndamento = (async () => {
        const linhas = (await db.query(
            `select distinct ai.codigo_anuncio_item
             from anuncio_item ai
             join anuncio a on a.id_anuncio = ai.id_anuncio
             where a.status_anuncio in ('ativo', 'pausado', 'em_analise')`,
        )) as { codigo_anuncio_item: string }[];
        const codigos = [...new Set(linhas.map((l) => codigoMLBDoItem(l.codigo_anuncio_item)).filter((c): c is string => !!c))];

        const accessToken = await obterTokenAcessoMercadoLivre();
        for (let i = 0; i < codigos.length; i += PARALELISMO_VARREDURA) {
            await Promise.all(
                codigos.slice(i, i + PARALELISMO_VARREDURA).map((codigo) =>
                    sincronizarPromocoesItem(accessToken, codigo).catch((erro) =>
                        console.error(`Falha ao sincronizar promoções do item ${codigo}:`, erro),
                    ),
                ),
            );
        }

        // Anúncio que saiu de ativo/pausado não é mais varrido: sem isto, a promoção dele ficaria
        // gravada para sempre.
        await db.query(
            `delete pa from promocao_anuncio pa
             join anuncio a on a.id_anuncio = pa.id_anuncio
             where a.status_anuncio not in ('ativo', 'pausado')`,
        );
        ultimaVarredura = Date.now();
    })().finally(() => {
        varreduraEmAndamento = null;
    });

    return varreduraEmAndamento;
};

const agendarVarreduraSeAntiga = () => {
    if (Date.now() - ultimaVarredura < INTERVALO_VARREDURA_MS) return;
    sincronizarPromocoesConta().catch((erro) => console.error("Falha na varredura de promoções:", erro));
};

// ======================= CONSULTA =======================

// Dados locais de cada MLB: o anúncio a que pertence, o preço cheio e o maior custo entre os
// produtos vinculados — o pior caso, que é o que decide se a promoção dá prejuízo.
type DadosItemLocal = {
    id_anuncio: number;
    titulo_anuncio: string;
    preco: number | null;
    custo: number | null;
    quantidade: number | null;
};

const buscarDadosItensLocais = async (codigos: string[]): Promise<Map<string, DadosItemLocal>> => {
    const mapa = new Map<string, DadosItemLocal>();
    if (codigos.length === 0) return mapa;

    const linhas = (await db.query(
        `select
            regexp_substr(ai.codigo_anuncio_item, '^MLB[0-9]+') as codigo_item_ml,
            a.id_anuncio,
            a.titulo_anuncio,
            max(ai.valor_venda_anuncio_item) as preco,
            max(nullif(p.custo_produto, 0)) as custo,
            sum(ai.quantidade_anuncio_item) as quantidade
         from anuncio_item ai
         join anuncio a on a.id_anuncio = ai.id_anuncio
         left join produto p on p.id_produto = ai.id_produto
         where regexp_substr(ai.codigo_anuncio_item, '^MLB[0-9]+') in (?)
         group by 1, 2, 3`,
        [codigos],
    )) as (DadosItemLocal & { codigo_item_ml: string })[];

    for (const l of linhas) {
        mapa.set(l.codigo_item_ml, {
            id_anuncio: l.id_anuncio,
            titulo_anuncio: l.titulo_anuncio,
            preco: l.preco !== null ? Number(l.preco) : null,
            custo: l.custo !== null ? Number(l.custo) : null,
            quantidade: l.quantidade !== null ? Number(l.quantidade) : null,
        });
    }
    return mapa;
};

const listarPromocoesLocais = async (filtro: { idAnuncio?: number; tipo?: string } = {}): Promise<PromocaoLocal[]> => {
    const condicoes: string[] = [];
    const parametros: unknown[] = [];
    if (filtro.idAnuncio) {
        condicoes.push("pa.id_anuncio = ?");
        parametros.push(filtro.idAnuncio);
    }
    if (filtro.tipo) {
        condicoes.push("pa.tipo_promocao_anuncio = ?");
        parametros.push(filtro.tipo);
    }

    const linhas = (await db.query(
        `select
            pa.codigo_item_ml,
            pa.id_anuncio,
            a.titulo_anuncio,
            pa.tipo_promocao_anuncio as tipo,
            pa.codigo_promocao_ml as codigo_campanha,
            pa.nome_promocao_anuncio as nome,
            pa.status_promocao_anuncio as status,
            pa.preco_original_promocao_anuncio as preco_original,
            pa.preco_promocao_anuncio as preco_promocional,
            pa.preco_minimo_promocao_anuncio as preco_minimo,
            pa.preco_maximo_promocao_anuncio as preco_maximo,
            pa.preco_sugerido_promocao_anuncio as preco_sugerido,
            pa.codigo_oferta_ml as codigo_oferta,
            pa.inicio_promocao_anuncio as inicio,
            pa.fim_promocao_anuncio as fim
         from promocao_anuncio pa
         join anuncio a on a.id_anuncio = pa.id_anuncio
         ${condicoes.length ? `where ${condicoes.join(" and ")}` : ""}
         order by a.titulo_anuncio, pa.codigo_item_ml`,
        parametros,
    )) as PromocaoLocal[];

    const custos = await buscarDadosItensLocais([...new Set(linhas.map((l) => l.codigo_item_ml))]);
    return linhas.map((l) => ({
        ...l,
        preco_original: l.preco_original !== null ? Number(l.preco_original) : null,
        preco_promocional: l.preco_promocional !== null ? Number(l.preco_promocional) : null,
        preco_minimo: l.preco_minimo !== null ? Number(l.preco_minimo) : null,
        preco_maximo: l.preco_maximo !== null ? Number(l.preco_maximo) : null,
        preco_sugerido: l.preco_sugerido !== null ? Number(l.preco_sugerido) : null,
        custo: custos.get(l.codigo_item_ml)?.custo ?? null,
    }));
};

// Tela de campanhas: as campanhas da conta, cada uma com os itens que o ML devolve para ela, e os
// descontos próprios. Campanhas vêm ao vivo do ML (são poucas); descontos próprios vêm da tabela
// local, que a varredura em segundo plano mantém em dia.
export const listarCampanhasEPromocoes = async (): Promise<{
    campanhas: CampanhaPromocao[];
    descontos: PromocaoLocal[];
}> => {
    agendarVarreduraSeAntiga();

    const accessToken = await obterTokenAcessoMercadoLivre();
    const conta = await buscarConfiguracaoMercadoLivre();
    const idUsuario = conta?.id_usuario_token_mercado_livre;
    if (!idUsuario) throw { status: 409, message: "Conecte a conta do Mercado Livre em Configurações." };

    const campanhasML = await buscarCampanhasMercadoLivre(accessToken, idUsuario);
    const itensPorCampanha = await Promise.all(
        campanhasML.map((c) =>
            buscarItensCampanhaMercadoLivre(accessToken, c.id, c.type).catch((erro) => {
                console.error(`Falha ao listar itens da campanha ${c.id}:`, erro);
                return [];
            }),
        ),
    );

    const codigos = [...new Set(itensPorCampanha.flat().map((i) => i.id).filter(Boolean))];
    const locais = await buscarDadosItensLocais(codigos);

    const campanhas: CampanhaPromocao[] = campanhasML.map((c, indice) => ({
        codigo: c.id,
        tipo: c.type,
        nome: c.name ?? null,
        status: c.status,
        inicio: c.start_date ?? null,
        fim: c.finish_date ?? null,
        prazo_adesao: c.deadline_date ?? null,
        itens: itensPorCampanha[indice]
            .filter((i) => STATUS_ML[i.status])
            .map((i): ItemCampanhaPromocao => {
                const local = locais.get(i.id);
                const estoque = lerEstoquePromocao(i.stock);
                return {
                    codigo_item_ml: i.id,
                    id_anuncio: local?.id_anuncio ?? null,
                    titulo_anuncio: local?.titulo_anuncio ?? null,
                    status: STATUS_ML[i.status],
                    preco_original: precoOuNulo(i.original_price) ?? local?.preco ?? null,
                    preco_promocional: i.status === "candidate" ? null : precoOuNulo(i.price),
                    preco_minimo: precoOuNulo(i.min_discounted_price),
                    preco_maximo: precoOuNulo(i.max_discounted_price),
                    preco_sugerido: precoOuNulo(i.suggested_discounted_price),
                    codigo_oferta: i.offer_id ?? null,
                    custo: local?.custo ?? null,
                    estoque_minimo: estoque.minimo,
                    estoque_maximo: estoque.maximo,
                    estoque_reservado: estoque.reservado,
                    quantidade_anunciada: local?.quantidade ?? null,
                };
            }),
    }));

    const descontos = await listarPromocoesLocais({ tipo: TIPO_DESCONTO_PROPRIO });
    return { campanhas, descontos };
};

// Itens de um anúncio para o formulário de desconto: atualiza as promoções deles no ML antes (é uma
// chamada por MLB) para o formulário não oferecer criar um desconto que já existe.
export const listarItensAnuncioParaPromocao = async (idAnuncio: number): Promise<ItemAnuncioPromocao[]> => {
    const codigos = await codigosMLBDoAnuncio(idAnuncio);
    if (codigos.length === 0) {
        throw { status: 400, message: "Este anúncio ainda não foi publicado no Mercado Livre." };
    }

    await sincronizarPromocoesAnuncio(idAnuncio);

    const nomes = (await db.query(
        `select regexp_substr(codigo_anuncio_item, '^MLB[0-9]+') as codigo_item_ml,
                group_concat(nome_anuncio_item separator ' · ') as nome
         from anuncio_item where id_anuncio = ? group by 1`,
        [idAnuncio],
    )) as { codigo_item_ml: string; nome: string | null }[];
    const nomePorCodigo = new Map(nomes.map((n) => [n.codigo_item_ml, n.nome]));

    const locais = await buscarDadosItensLocais(codigos);
    const promocoes = await listarPromocoesLocais({ idAnuncio });

    return codigos.map((codigo) => ({
        codigo_item_ml: codigo,
        nome: nomePorCodigo.get(codigo) ?? null,
        preco: locais.get(codigo)?.preco ?? null,
        custo: locais.get(codigo)?.custo ?? null,
        promocoes: promocoes.filter((p) => p.codigo_item_ml === codigo),
    }));
};

// ======================= AÇÕES =======================

// Prejuízo é aviso, não bloqueio: pode ser decisão do vendedor (queima de estoque). Mas tem de ser
// uma decisão — sem a confirmação explícita, o pedido volta com o código para a tela perguntar.
const exigirConfirmacaoSeAbaixoDoCusto = (preco: number, custo: number | null, confirmado?: boolean) => {
    if (custo === null || preco >= custo || confirmado) return;
    throw {
        status: 409,
        message: `O preço promocional fica abaixo do custo do produto (R$ ${custo.toFixed(2).replace(".", ",")}).`,
        details: { codigo: "MARGEM_NEGATIVA", custo },
    };
};

const exigirItemLocal = async (codigoItemML: string): Promise<DadosItemLocal> => {
    const local = (await buscarDadosItensLocais([codigoItemML])).get(codigoItemML);
    if (!local) throw { status: 404, message: "Anúncio não encontrado no sistema." };
    return local;
};

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export const criarDescontoProprio = async (codigoItemML: string, dados: DescontoProprio): Promise<void> => {
    const local = await exigirItemLocal(codigoItemML);
    const preco = Number(dados.preco_promocional);

    if (!Number.isFinite(preco) || preco <= 0) throw { status: 400, message: "Informe o preço promocional." };
    if (local.preco !== null && preco >= local.preco) {
        throw { status: 400, message: "O preço promocional precisa ser menor que o preço do anúncio." };
    }
    if (!DATA_ISO.test(dados.inicio ?? "") || !DATA_ISO.test(dados.fim ?? "")) {
        throw { status: 400, message: "Informe o início e o fim da promoção." };
    }
    if (dados.fim < dados.inicio) throw { status: 400, message: "O fim precisa ser depois do início." };

    exigirConfirmacaoSeAbaixoDoCusto(preco, local.custo, dados.confirmar_margem_negativa);

    // O ML compara só a data, não a hora; mandar o dia inteiro evita o fim cair um dia antes por fuso.
    const accessToken = await obterTokenAcessoMercadoLivre();
    await aplicarPromocaoItemMercadoLivre(accessToken, codigoItemML, {
        promotion_type: TIPO_DESCONTO_PROPRIO,
        deal_price: preco,
        start_date: `${dados.inicio}T00:00:00`,
        finish_date: `${dados.fim}T23:59:59`,
    });
    await sincronizarPromocoesItem(accessToken, codigoItemML);
};

export const removerDescontoProprio = async (codigoItemML: string): Promise<void> => {
    await exigirItemLocal(codigoItemML);
    const accessToken = await obterTokenAcessoMercadoLivre();
    await removerPromocaoItemMercadoLivre(accessToken, codigoItemML, { promotion_type: TIPO_DESCONTO_PROPRIO });
    await sincronizarPromocoesItem(accessToken, codigoItemML);
};

// Oferta relâmpago: além do preço, o vendedor reserva unidades para ela, dentro da faixa que o ML
// devolve no convite; a oferta acaba sozinha quando a reserva esgota. A faixa só vem na listagem da
// campanha (o recurso do item não a traz sempre), então é relida ali, na hora, como o convite.
const validarEstoqueRelampago = async (
    accessToken: string,
    codigoItemML: string,
    codigoCampanha: string,
    estoqueInformado: unknown,
    quantidadeAnunciada: number | null,
): Promise<number> => {
    const estoque = Number(estoqueInformado);
    if (!Number.isInteger(estoque) || estoque < 1) {
        throw { status: 400, message: "Informe quantas unidades reservar para a oferta." };
    }

    const itemCampanha = await buscarItemNaCampanhaMercadoLivre(accessToken, codigoCampanha, TIPO_OFERTA_RELAMPAGO, codigoItemML);
    const faixa = lerEstoquePromocao(itemCampanha?.stock);
    if (faixa.minimo !== null && estoque < faixa.minimo) {
        throw { status: 400, message: `Reserve no mínimo ${faixa.minimo} unidades nesta oferta.` };
    }
    if (faixa.maximo !== null && estoque > faixa.maximo) {
        throw { status: 400, message: `Reserve no máximo ${faixa.maximo} unidades nesta oferta.` };
    }
    if (quantidadeAnunciada !== null && estoque > quantidadeAnunciada) {
        throw { status: 400, message: `O anúncio tem só ${quantidadeAnunciada} unidades disponíveis.` };
    }
    return estoque;
};

// Aderir a uma campanha para a qual o item foi convidado. Duas formas, conforme a campanha:
// com oferta pronta (o convite traz offer_id e o preço já vem definido pelo ML) ou com preço
// escolhido pelo vendedor dentro da faixa que o convite traz. Oferta relâmpago é sempre a
// segunda, com as unidades reservadas a mais.
export const aderirCampanha = async (codigoItemML: string, dados: AdesaoCampanha): Promise<void> => {
    const local = await exigirItemLocal(codigoItemML);
    if (!dados.codigo_campanha || !dados.tipo) throw { status: 400, message: "Campanha não informada." };

    const accessToken = await obterTokenAcessoMercadoLivre();
    // O convite é relido do ML na hora: é ele que diz se ainda vale, a faixa de preço e a oferta.
    await sincronizarPromocoesItem(accessToken, codigoItemML);
    const [convite] = (await listarPromocoesLocais({ idAnuncio: local.id_anuncio })).filter(
        (p) => p.codigo_item_ml === codigoItemML && p.codigo_campanha === dados.codigo_campanha && p.tipo === dados.tipo,
    );

    if (!convite) throw { status: 404, message: "Este anúncio não foi convidado para a campanha." };
    if (convite.status !== "candidato") throw { status: 409, message: "Este anúncio já participa da campanha." };

    const corpo: Record<string, unknown> = { promotion_id: dados.codigo_campanha, promotion_type: dados.tipo };
    const relampago = dados.tipo === TIPO_OFERTA_RELAMPAGO;
    let precoFinal: number | null;

    if (relampago) {
        corpo.stock = await validarEstoqueRelampago(
            accessToken, codigoItemML, dados.codigo_campanha, dados.estoque, local.quantidade,
        );
    }

    if (!relampago && convite.codigo_oferta && dados.preco_promocional === undefined) {
        corpo.offer_id = convite.codigo_oferta;
        precoFinal = convite.preco_sugerido ?? convite.preco_maximo ?? null;
    } else {
        const preco = Number(dados.preco_promocional);
        if (!Number.isFinite(preco) || preco <= 0) throw { status: 400, message: "Informe o preço promocional." };
        if (convite.preco_minimo !== null && preco < convite.preco_minimo) {
            throw { status: 400, message: `O Mercado Livre aceita no mínimo R$ ${convite.preco_minimo.toFixed(2).replace(".", ",")} nesta campanha.` };
        }
        if (convite.preco_maximo !== null && preco > convite.preco_maximo) {
            throw { status: 400, message: `O Mercado Livre aceita no máximo R$ ${convite.preco_maximo.toFixed(2).replace(".", ",")} nesta campanha.` };
        }
        corpo.deal_price = preco;
        if (convite.codigo_oferta) corpo.offer_id = convite.codigo_oferta;
        precoFinal = preco;
    }

    if (precoFinal !== null) exigirConfirmacaoSeAbaixoDoCusto(precoFinal, local.custo, dados.confirmar_margem_negativa);

    await aplicarPromocaoItemMercadoLivre(accessToken, codigoItemML, corpo);
    await sincronizarPromocoesItem(accessToken, codigoItemML);
};

export const sairCampanha = async (codigoItemML: string, codigoCampanha: string, tipo: string): Promise<void> => {
    await exigirItemLocal(codigoItemML);
    if (!codigoCampanha || !tipo) throw { status: 400, message: "Campanha não informada." };

    const [atual] = (await db.query(
        `select codigo_oferta_ml from promocao_anuncio
         where codigo_item_ml = ? and codigo_promocao_ml = ? and tipo_promocao_anuncio = ?`,
        [codigoItemML, codigoCampanha, tipo],
    )) as { codigo_oferta_ml: string | null }[];

    const accessToken = await obterTokenAcessoMercadoLivre();
    await removerPromocaoItemMercadoLivre(accessToken, codigoItemML, {
        promotion_type: tipo,
        promotion_id: codigoCampanha,
        ...(atual?.codigo_oferta_ml ? { offer_id: atual.codigo_oferta_ml } : {}),
    });
    await sincronizarPromocoesItem(accessToken, codigoItemML);
};

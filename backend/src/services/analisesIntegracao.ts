// Análises da API de integração (#47) que cruzam dados que nenhuma tela cruza: visitas do ML com
// vendas, tarifa simulada com custo e frete, estoque com ritmo de venda. Tudo só leitura.
import { db } from "../utils/banco.js";
import { buscarVisitasDiariasML, buscarVisitasItensML, obterTokenAcessoMercadoLivre } from "../utils/mercadoLivre.js";
import { consultarTarifasEmLote, isCodigoMLB } from "./anuncios.js";
import { ErroController } from "../models/utils.js";

// AAAA-MM-DD de `diasAtras` dias antes de hoje, no fuso do servidor (Brasília).
const dataLocal = (diasAtras = 0) => {
    const d = new Date();
    d.setDate(d.getDate() - diasAtras);
    return d.toLocaleDateString("sv-SE");
};

const arredondar = (n: number) => Number(n.toFixed(2));

// Erros do ML viram 502/409 com mensagem própria: um 401 do ML não pode parecer token de integração inválido.
const doML = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
        return await fn();
    } catch (error) {
        const erro = error as { status?: number; message?: string };
        if (!erro?.status) throw { status: 409, message: "O Mercado Livre não está conectado no Kaxa." } as ErroController;
        throw { status: 502, message: `Mercado Livre recusou a consulta: ${erro.message ?? "erro desconhecido"}` } as ErroController;
    }
};

// MLBs de cada anúncio: o próprio código, ou os dos itens quando é anúncio de família (FAM-...).
const mlbsPorAnuncio = async (idAnuncio?: number) => {
    const linhas = (await db.query(
        `select a.id_anuncio, a.codigo_anuncio, ai.codigo_anuncio_item
         from anuncio a left join anuncio_item ai on ai.id_anuncio = a.id_anuncio
         where a.status_anuncio in ('ativo', 'pausado') ${idAnuncio ? "and a.id_anuncio = ?" : ""}`,
        idAnuncio ? [idAnuncio] : [],
    )) as { id_anuncio: number; codigo_anuncio: string; codigo_anuncio_item: string | null }[];
    const mapa = new Map<number, Set<string>>();
    for (const l of linhas) {
        const conjunto = mapa.get(l.id_anuncio) ?? new Set<string>();
        if (isCodigoMLB(l.codigo_anuncio)) conjunto.add(l.codigo_anuncio);
        else if (l.codigo_anuncio_item && isCodigoMLB(l.codigo_anuncio_item)) conjunto.add(l.codigo_anuncio_item);
        mapa.set(l.id_anuncio, conjunto);
    }
    return mapa;
};

// Visitas mudam devagar e o ML limita chamadas: guarda por algumas horas o lote de cada período.
const CACHE_VISITAS_MS = 3 * 60 * 60 * 1000;
const cacheVisitas = new Map<string, { expiraEm: number; visitas: Map<string, number> }>();

const visitasDoPeriodo = async (ids: string[], dias: number) => {
    const chave = String(dias);
    const emCache = cacheVisitas.get(chave);
    if (emCache && emCache.expiraEm > Date.now() && ids.every((id) => emCache.visitas.has(id))) return emCache.visitas;
    const visitas = await doML(async () => buscarVisitasItensML(await obterTokenAcessoMercadoLivre(), ids, dias));
    cacheVisitas.set(chave, { expiraEm: Date.now() + CACHE_VISITAS_MS, visitas });
    return visitas;
};

// Visitas, vendas e conversão (pedidos ÷ visitas) de cada anúncio ativo ou pausado nos últimos `dias`
// dias fechados (até ontem), a mesma janela das visitas do ML.
export const desempenhoAnuncios = async (dias: number) => {
    const dataDe = dataLocal(dias);
    const dataAte = dataLocal(1);
    const [mlbs, anuncios, vendas] = await Promise.all([
        mlbsPorAnuncio(),
        db.query(
            `select id_anuncio, codigo_anuncio, titulo_anuncio, tipo_anuncio, status_anuncio
             from anuncio where status_anuncio in ('ativo', 'pausado')`,
        ) as Promise<{ id_anuncio: number; codigo_anuncio: string; titulo_anuncio: string; tipo_anuncio: string; status_anuncio: string }[]>,
        db.query(
            `select ai.id_anuncio, count(distinct v.id_venda) as pedidos, sum(vi.quantidade_venda_item) as unidades,
                    sum(vi.valor_venda_item * vi.quantidade_venda_item) as faturamento
             from venda v join venda_item vi on vi.id_venda = v.id_venda
             join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
             where v.status_venda = 'pago' and v.data_venda >= ? and v.data_venda < ? + interval 1 day
             group by ai.id_anuncio`,
            [dataDe, dataAte],
        ) as Promise<{ id_anuncio: number; pedidos: bigint; unidades: number; faturamento: number }[]>,
    ]);
    const visitas = await visitasDoPeriodo([...new Set([...mlbs.values()].flatMap((c) => [...c]))], dias);
    const vendasPorAnuncio = new Map(vendas.map((v) => [v.id_anuncio, v]));

    return {
        periodo: { data_de: dataDe, data_ate: dataAte },
        anuncios: anuncios
            .map((a) => {
                const totalVisitas = [...(mlbs.get(a.id_anuncio) ?? [])].reduce((soma, id) => soma + (visitas.get(id) ?? 0), 0);
                const venda = vendasPorAnuncio.get(a.id_anuncio);
                const pedidos = Number(venda?.pedidos ?? 0);
                return {
                    ...a,
                    visitas: totalVisitas,
                    pedidos,
                    unidades: Number(venda?.unidades ?? 0),
                    faturamento: arredondar(Number(venda?.faturamento ?? 0)),
                    conversao_percentual: totalVisitas > 0 ? arredondar((pedidos / totalVisitas) * 100) : null,
                };
            })
            .sort((x, y) => y.visitas - x.visitas),
    };
};

// Visitas e unidades vendidas por dia de um anúncio (dias fechados, até ontem), para ver tendência e
// efeito de mudanças.
export const visitasDiariasAnuncio = async (idAnuncio: number, dias: number) => {
    const mlbs = [...((await mlbsPorAnuncio(idAnuncio)).get(idAnuncio) ?? [])];
    if (mlbs.length === 0) throw { status: 404, message: "Anúncio ativo ou pausado com MLB não encontrado" } as ErroController;
    const token = await doML(() => obterTokenAcessoMercadoLivre());
    const porDia = new Map<string, { visitas: number; unidades: number }>();
    for (let i = dias; i >= 1; i--) porDia.set(dataLocal(i), { visitas: 0, unidades: 0 });
    for (const id of mlbs) {
        for (const { data, visitas } of await doML(() => buscarVisitasDiariasML(token, id, dias))) {
            const dia = porDia.get(data);
            if (dia) dia.visitas += visitas;
        }
    }
    const vendas = (await db.query(
        `select date_format(v.data_venda, '%Y-%m-%d') as data, sum(vi.quantidade_venda_item) as unidades
         from venda v join venda_item vi on vi.id_venda = v.id_venda
         join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
         where v.status_venda = 'pago' and ai.id_anuncio = ? and v.data_venda >= ? and v.data_venda < ?
         group by 1`,
        [idAnuncio, dataLocal(dias), dataLocal()],
    )) as { data: string; unidades: number }[];
    for (const v of vendas) {
        const dia = porDia.get(v.data);
        if (dia) dia.unidades = Number(v.unidades);
    }
    return [...porDia].map(([data, d]) => ({ data, ...d }));
};

// Quanto sobra por unidade vendendo o anúncio a `preco`, nos dois tipos de anúncio: tarifa real do
// ML para o preço e a categoria, custo dos produtos vinculados e frete médio das vendas recentes.
export const simularPrecoAnuncio = async (idAnuncio: number, preco: number) => {
    const [anuncio] = (await db.query(
        `select a.id_anuncio, a.titulo_anuncio, a.tipo_anuncio,
                min(ai.valor_venda_anuncio_item) as preco_atual,
                min(p.id_categoria) as id_categoria,
                min(p.custo_produto) as custo_minimo, max(p.custo_produto) as custo_maximo, avg(p.custo_produto) as custo_medio
         from anuncio a
         join anuncio_item ai on ai.id_anuncio = a.id_anuncio
         left join produto p on p.id_produto = ai.id_produto
         where a.id_anuncio = ? group by a.id_anuncio`,
        [idAnuncio],
    )) as {
        id_anuncio: number; titulo_anuncio: string; tipo_anuncio: string; preco_atual: number; id_categoria: number | null;
        custo_minimo: number | null; custo_maximo: number | null; custo_medio: number | null;
    }[];
    if (!anuncio) throw { status: 404, message: "Anúncio não encontrado" } as ErroController;

    // Frete que o vendedor pagou por unidade nas vendas dos últimos 90 dias deste anúncio.
    const [frete] = (await db.query(
        `select sum(v.frete_venda * vi.quantidade_venda_item * vi.valor_venda_item / t.total) / nullif(sum(vi.quantidade_venda_item), 0) as por_unidade
         from venda v
         join venda_item vi on vi.id_venda = v.id_venda
         join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
         join (select id_venda, sum(valor_venda_item * quantidade_venda_item) as total from venda_item group by id_venda) t on t.id_venda = v.id_venda
         where ai.id_anuncio = ? and v.status_venda = 'pago' and v.frete_venda is not null and v.data_venda >= ?`,
        [idAnuncio, dataLocal(89)],
    )) as { por_unidade: number | null }[];
    const fretePorUnidade = frete?.por_unidade == null ? null : arredondar(Number(frete.por_unidade));
    const custo = anuncio.custo_medio == null ? null : Number(anuncio.custo_medio);

    const precos = [...new Set([preco, Number(anuncio.preco_atual)])];
    const tipos = ["classico", "premium"] as const;
    const tarifas = new Map(
        (await doML(() => consultarTarifasEmLote(precos.flatMap((p) => tipos.map((tipo_anuncio) => ({ preco: p, tipo_anuncio, id_categoria: anuncio.id_categoria }))))))
            .map((t) => [t.chave, t.tarifa]),
    );
    const cenario = (p: number, tipo: (typeof tipos)[number]) => {
        const tarifa = tarifas.get(`${p}|${tipo}|${anuncio.id_categoria ?? ""}`) ?? null;
        const lucro = tarifa == null ? null : p - tarifa - (fretePorUnidade ?? 0) - (custo ?? 0);
        return {
            preco: p,
            tipo_anuncio: tipo,
            tarifa_ml: tarifa,
            lucro_por_unidade: lucro == null ? null : arredondar(lucro),
            margem_percentual: lucro == null ? null : arredondar((lucro / p) * 100),
        };
    };

    return {
        id_anuncio: anuncio.id_anuncio,
        titulo_anuncio: anuncio.titulo_anuncio,
        tipo_anuncio_atual: anuncio.tipo_anuncio,
        preco_atual: Number(anuncio.preco_atual),
        custo_medio: custo == null ? null : arredondar(custo),
        custo_minimo: anuncio.custo_minimo == null ? null : Number(anuncio.custo_minimo),
        custo_maximo: anuncio.custo_maximo == null ? null : Number(anuncio.custo_maximo),
        frete_medio_por_unidade: fretePorUnidade,
        cenarios: precos.flatMap((p) => tipos.map((tipo) => cenario(p, tipo))),
    };
};

export const SITUACOES_COBERTURA = ["sem_estoque", "acabando", "ok", "parado", "inativo"] as const;
type SituacaoCobertura = (typeof SITUACOES_COBERTURA)[number];
const ORDEM_SITUACAO: Record<SituacaoCobertura, number> = { sem_estoque: 0, acabando: 1, ok: 2, parado: 3, inativo: 4 };
const DIAS_ACABANDO = 15;

// Ritmo de venda de cada produto nos últimos `dias` contra o estoque: quantos dias ainda dura, o que
// já acabou e o que está parado. Sem custo quando o token não tem a área custos.
export const coberturaEstoque = async (dias: number, comCusto: boolean) => {
    const dataDe = dataLocal(dias - 1);
    const linhas = (await db.query(
        `select p.id_produto, p.sku_produto, p.nome_produto, f.nome_familia, p.quantidade_produto, p.custo_produto,
                coalesce(v.unidades, 0) as unidades_periodo, v.ultima_venda,
                (select max(e.data_entrada_estoque) from entrada_estoque e
                   join entrada_estoque_item ei on ei.id_entrada_estoque = e.id_entrada_estoque
                  where ei.id_produto = p.id_produto) as ultima_compra
         from produto p
         left join familia f on f.id_familia = p.id_familia
         left join (
             select coalesce(vi.id_produto, ai.id_produto) as id_produto,
                    sum(case when v.data_venda >= ? then vi.quantidade_venda_item else 0 end) as unidades,
                    max(v.data_venda) as ultima_venda
             from venda v join venda_item vi on vi.id_venda = v.id_venda
             left join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
             where v.status_venda = 'pago'
             group by 1
         ) v on v.id_produto = p.id_produto`,
        [dataDe],
    )) as {
        id_produto: number; sku_produto: string; nome_produto: string; nome_familia: string | null; quantidade_produto: number;
        custo_produto: number | null; unidades_periodo: number; ultima_venda: Date | null; ultima_compra: Date | null;
    }[];

    return linhas
        .map(({ custo_produto, ...l }) => {
            const unidades = Number(l.unidades_periodo);
            const estoque = Number(l.quantidade_produto);
            const mediaDiaria = unidades / dias;
            const diasCobertura = mediaDiaria > 0 ? Math.floor(Math.max(estoque, 0) / mediaDiaria) : null;
            const situacao: SituacaoCobertura =
                estoque <= 0 ? (unidades > 0 ? "sem_estoque" : "inativo")
                : unidades === 0 ? "parado"
                : diasCobertura! <= DIAS_ACABANDO ? "acabando"
                : "ok";
            return {
                ...l,
                unidades_periodo: unidades,
                media_diaria: arredondar(mediaDiaria),
                dias_cobertura: diasCobertura,
                situacao,
                ...(comCusto
                    ? { custo_produto, valor_em_estoque: custo_produto == null ? null : arredondar(Math.max(estoque, 0) * Number(custo_produto)) }
                    : {}),
            };
        })
        .sort((a, b) =>
            ORDEM_SITUACAO[a.situacao] - ORDEM_SITUACAO[b.situacao]
            || (a.dias_cobertura ?? Infinity) - (b.dias_cobertura ?? Infinity)
            || b.quantidade_produto - a.quantidade_produto,
        );
};

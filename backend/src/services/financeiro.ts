import { db, termoLike } from "../utils/banco.js";
import { filtrarPeriodo } from "../utils/periodo.js";
import { AgrupamentoLucro, CompraDetalhe, FiltroCompras, FiltroFinanceiro, GraoSerie, ItemCustoAusente, ItemRegiao, LinhaRankingLucro, PontoSerie, RegraCustoEstimado, ResumoFinanceiro, TotaisVisaoGeral, VisaoGeralFinanceiro } from "../models/financeiro.js";
import { ErroController } from "../models/utils.js";
import { consultarTarifasEmLote } from "./anuncios.js";

type LinhaBase = {
    id_venda_item: number;
    id_venda: number;
    cod_venda: string;
    data_venda: Date | string;
    valor_venda_item: number;
    quantidade_venda_item: number;
    custo_venda_item: number | null;
    tarifa_venda_item: number | null;
    // Frete da venda dividido entre os itens pelo valor de cada um.
    frete_rateado: number | null;
    // Nulos em item de venda manual, que não passa por anúncio (#50).
    codigo_anuncio_item: string | null;
    id_anuncio_item: number | null;
    ignorar_custo_anuncio_item: number | boolean | null;
    id_anuncio: number | null;
    codigo_anuncio: string | null;
    titulo_anuncio: string | null;
    tipo_anuncio: "classico" | "premium" | null;
    id_categoria: number | null;
    id_produto: number | null;
    nome_produto: string | null;
    sku_produto: string | null;
    id_familia: number | null;
    nome_familia: string | null;
    nome_categoria: string | null;
    origem_venda: "mercado_livre" | "manual";
    estado_venda: string | null;
    imagem_anuncio: string | null;
};

// Base de todo o módulo financeiro: uma linha por item vendido, só de vendas "pago" (venda
// cancelada é ignorada no financeiro, conforme #25 — "Venda cancelada deve ser ignorada ou abatida
// conforme status salvo"; hoje o comportamento adotado é ignorar).
const buscarLinhasFinanceiro = async (filtros: FiltroFinanceiro): Promise<LinhaBase[]> => {
    const condicoes = ["v.status_venda = 'pago'"];
    const parametros: (string | number)[] = [];

    filtrarPeriodo("v.data_venda", filtros, condicoes, parametros);
    if (filtros.id_anuncio) {
        condicoes.push("a.id_anuncio = ?");
        parametros.push(filtros.id_anuncio);
    }
    if (filtros.id_produto) {
        condicoes.push("coalesce(vi.id_produto, ai.id_produto) = ?");
        parametros.push(filtros.id_produto);
    }
    if (filtros.id_familia) {
        condicoes.push("p.id_familia = ?");
        parametros.push(filtros.id_familia);
    }

    // Item do ML chega ao produto pelo anúncio; item de venda manual aponta direto para ele (#50).
    return (await db.query(
        `select
            v.id_venda, v.cod_venda, v.data_venda, v.origem_venda, v.estado_venda,
            vi.id_venda_item, vi.valor_venda_item, vi.quantidade_venda_item, vi.custo_venda_item,
            vi.tarifa_venda_item,
            v.frete_venda * vi.valor_venda_item * vi.quantidade_venda_item / nullif(
                (select sum(vi2.valor_venda_item * vi2.quantidade_venda_item) from venda_item vi2 where vi2.id_venda = v.id_venda), 0
            ) as frete_rateado,
            ai.codigo_anuncio_item, coalesce(vi.id_produto, ai.id_produto) as id_produto, vi.id_anuncio_item,
            ai.ignorar_custo_anuncio_item,
            a.id_anuncio, a.codigo_anuncio, a.titulo_anuncio, a.tipo_anuncio,
            p.id_categoria,
            p.nome_produto, p.sku_produto, p.id_familia,
            f.nome_familia, c.nome_categoria,
            (select im.url_imagem from imagem im
               join anuncio_item ai2 on ai2.id_anuncio_item = im.id_anuncio_item
              where ai2.id_anuncio = a.id_anuncio
              order by im.ordem_exibicao_imagem, im.id_imagem limit 1) as imagem_anuncio
         from venda v
         join venda_item vi on vi.id_venda = v.id_venda
         left join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
         left join anuncio a on a.id_anuncio = ai.id_anuncio
         left join produto p on p.id_produto = coalesce(vi.id_produto, ai.id_produto)
         left join familia f on f.id_familia = p.id_familia
         left join categoria c on c.id_categoria = p.id_categoria
         where ${condicoes.join(" and ")}
         order by v.data_venda desc`,
        parametros,
    )) as LinhaBase[];
};

const faturamentoDaLinha = (linha: LinhaBase) => linha.valor_venda_item * linha.quantidade_venda_item;

// Um item só conta como "custo ausente" se o aviso dele não tiver sido dispensado no anúncio. O
// item continua entrando no faturamento e no lucro (com custo zero) — dispensar o aviso não muda
// número nenhum, só para de cobrar um vínculo que o usuário já decidiu que não vai existir.
const custoAusenteVisivel = (linha: LinhaBase) =>
    linha.custo_venda_item === null && !linha.ignorar_custo_anuncio_item;
const custoDaLinha = (linha: LinhaBase) => linha.custo_venda_item ?? 0;
// Tarifa de venda e frete que o ML desconta do repasse: saem do lucro e do caixa.
const tarifasMLDaLinha = (linha: LinhaBase) => (linha.tarifa_venda_item ?? 0) + (linha.frete_rateado ?? 0);
const lucroDaLinha = (linha: LinhaBase) => faturamentoDaLinha(linha) - custoDaLinha(linha) - tarifasMLDaLinha(linha);

// Uma linha por item vendido, com o que entrou e o que saiu, para a API de integração analisar em
// detalhe o que resumo e lucro mostram somado.
export const lancamentosFinanceiro = async (filtros: FiltroFinanceiro) =>
    (await buscarLinhasFinanceiro(filtros)).map((l) => ({
        id_venda: l.id_venda,
        cod_venda: l.cod_venda,
        data_venda: l.data_venda,
        origem_venda: l.origem_venda,
        estado_venda: l.estado_venda,
        id_anuncio: l.id_anuncio,
        codigo_anuncio_item: l.codigo_anuncio_item,
        titulo_anuncio: l.titulo_anuncio,
        tipo_anuncio: l.tipo_anuncio,
        id_produto: l.id_produto,
        sku_produto: l.sku_produto,
        nome_produto: l.nome_produto,
        nome_familia: l.nome_familia,
        nome_categoria: l.nome_categoria,
        quantidade: l.quantidade_venda_item,
        valor_unitario: Number(l.valor_venda_item),
        faturamento: Number(faturamentoDaLinha(l).toFixed(2)),
        custo: l.custo_venda_item === null ? null : Number(custoDaLinha(l).toFixed(2)),
        tarifa_ml: l.tarifa_venda_item === null ? null : Number(l.tarifa_venda_item),
        frete_rateado: l.frete_rateado === null ? null : Number(Number(l.frete_rateado).toFixed(2)),
        lucro: Number(lucroDaLinha(l).toFixed(2)),
    }));

// Gasto com reposição de estoque no período — todas as compras, tenham ou não sido vendidas. É o
// lado das saídas do fluxo de caixa, e não se confunde com o CMV calculado a partir das vendas.
const totalComprasNoPeriodo = async (filtros: FiltroFinanceiro): Promise<{ valor: number; total: number }> => {
    const condicoes: string[] = [];
    const parametros: (string | number)[] = [];

    filtrarPeriodo("e.data_entrada_estoque", filtros, condicoes, parametros);
    if (filtros.id_produto) {
        condicoes.push("ei.id_produto = ?");
        parametros.push(filtros.id_produto);
    }

    const where = condicoes.length ? `where ${condicoes.join(" and ")}` : "";

    const [linha] = (await db.query(
        `select
            coalesce(sum(ei.quantidade_entrada_estoque_item * ei.custo_unitario_entrada_item), 0) as valor,
            count(distinct e.id_entrada_estoque) as total
         from entrada_estoque e
         join entrada_estoque_item ei on ei.id_entrada_estoque = e.id_entrada_estoque
         ${where}`,
        parametros,
    )) as { valor: number; total: number }[];

    return { valor: Number(linha?.valor ?? 0), total: Number(linha?.total ?? 0) };
};

export const resumoFinanceiro = async (filtros: FiltroFinanceiro): Promise<ResumoFinanceiro> => {
    const [linhas, compras] = await Promise.all([
        buscarLinhasFinanceiro(filtros),
        totalComprasNoPeriodo(filtros),
    ]);

    const faturamento = linhas.reduce((soma, linha) => soma + faturamentoDaLinha(linha), 0);
    const custo = linhas.reduce((soma, linha) => soma + custoDaLinha(linha), 0);
    const tarifasML = linhas.reduce((soma, linha) => soma + tarifasMLDaLinha(linha), 0);
    const totalVendas = new Set(linhas.map((linha) => linha.id_venda)).size;
    const itensComCustoAusente = linhas.filter(custoAusenteVisivel).length;

    return {
        faturamento: Number(faturamento.toFixed(2)),
        custo: Number(custo.toFixed(2)),
        tarifas_ml: Number(tarifasML.toFixed(2)),
        lucro: Number((faturamento - custo - tarifasML).toFixed(2)),
        custo_compras: Number(compras.valor.toFixed(2)),
        resultado_caixa: Number((faturamento - tarifasML - compras.valor).toFixed(2)),
        total_vendas: totalVendas,
        total_compras: compras.total,
        itens_com_custo_ausente: itensComCustoAusente,
    };
};

// Chave/rótulo de agrupamento por linha, conforme #25 ("por produto, família, anúncio e período").
type GrupoDaLinha = {
    chave: string;
    rotulo: string;
    // Preenchido quando o grupo corresponde a um anúncio só — sempre no agrupamento por anúncio, e
    // também nos buckets sem vínculo dos outros dois. É o que permite à tela oferecer o atalho de
    // vinculação direto na linha.
    idAnuncio: number | null;
    // Produto que existe no sistema mas não pertence a nenhuma família. Não é uma lacuna de
    // cadastro: é um produto individual, e precisa aparecer como tal em vez de somar a um balde
    // "Sem família" junto com todos os outros.
    individual: boolean;
};

// "AAAA-MM-DD" no relógio do servidor. toISOString() converteria para UTC e jogaria no dia seguinte
// a venda das 21h às 24h (horário de Brasília), enquanto o agrupamento por mês já usava hora local.
const diaLocal = (data: Date) =>
    `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;

const chaveRotulo = (linha: LinhaBase, agruparPor: AgrupamentoLucro): GrupoDaLinha => {
    const data = new Date(linha.data_venda);
    // Item vendido por um anúncio sem produto do sistema vinculado. Numa visão por produto ou por
    // família ele não tem nome próprio a mostrar — vira uma linha só, "Sem produto vinculado", que
    // diz quantos anúncios estão ali dentro. Quebrar por anúncio aqui seria repetir a visão por
    // anúncio dentro da visão por produto.
    const semVinculo = { chave: "sem-vinculo", rotulo: "Sem produto vinculado", idAnuncio: null, individual: false };

    switch (agruparPor) {
        case "produto":
            if (!linha.id_produto) return semVinculo;
            return {
                chave: `produto-${linha.id_produto}`,
                rotulo: linha.nome_produto ?? "Produto sem nome",
                idAnuncio: null,
                individual: false,
            };
        case "familia":
            if (linha.id_familia) {
                return {
                    chave: `familia-${linha.id_familia}`,
                    rotulo: linha.nome_familia ?? "Família sem nome",
                    idAnuncio: null,
                    individual: false,
                };
            }
            if (!linha.id_produto) return semVinculo;
            return {
                chave: `produto-${linha.id_produto}`,
                rotulo: linha.nome_produto ?? "Produto sem nome",
                idAnuncio: null,
                individual: true,
            };
        case "categoria":
            if (!linha.id_produto) return semVinculo;
            return {
                chave: `categoria-${linha.id_categoria}`,
                rotulo: linha.nome_categoria ?? "Sem categoria",
                idAnuncio: null,
                individual: false,
            };
        case "anuncio":
            // Venda manual não tem anúncio: todas entram numa linha própria, em vez de sumirem do
            // ranking ou se misturarem com um anúncio.
            if (linha.id_anuncio === null) {
                return { chave: "venda-manual", rotulo: "Vendas manuais (sem anúncio)", idAnuncio: null, individual: false };
            }
            return { chave: `anuncio-${linha.id_anuncio}`, rotulo: linha.titulo_anuncio ?? "Anúncio sem título", idAnuncio: linha.id_anuncio, individual: false };
        case "semana": {
            // Segunda-feira da semana da venda, como chave estável para agrupar.
            const inicioSemana = new Date(data);
            const diaSemana = (inicioSemana.getDay() + 6) % 7; // 0 = segunda
            inicioSemana.setDate(inicioSemana.getDate() - diaSemana);
            const chave = diaLocal(inicioSemana);
            return { chave, rotulo: `Semana de ${chave}`, idAnuncio: null, individual: false };
        }
        case "mes": {
            const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
            return { chave, rotulo: chave, idAnuncio: null, individual: false };
        }
        case "dia":
        default: {
            const chave = diaLocal(data);
            return { chave, rotulo: chave, idAnuncio: null, individual: false };
        }
    }
};

export const lucroPorAgrupamento = async (
    filtros: FiltroFinanceiro,
    agruparPor: AgrupamentoLucro,
    grao?: GraoSerie,
): Promise<LinhaRankingLucro[]> => {
    const linhas = await buscarLinhasFinanceiro(filtros);
    const grupos = new Map<string, LinhaRankingLucro>();
    // Mesmos baldes da visão geral, para a série de cada grupo bater com o gráfico principal.
    const baldes = grao ? montarBaldes(filtros, grao, linhas) : null;
    // Unidades vendidas por foto em cada grupo: a imagem do grupo é a do anúncio que mais vendeu.
    const imagensDoGrupo = new Map<string, Map<string, number>>();
    // Fora da linha do grupo porque são conjuntos de deduplicação, não números somáveis: o mesmo
    // SKU e o mesmo anúncio se repetem a cada venda do grupo.
    const skusDoGrupo = new Map<string, Set<string>>();
    const anunciosDoGrupo = new Map<string, Set<number>>();

    for (const linha of linhas) {
        const { chave, rotulo, idAnuncio, individual } = chaveRotulo(linha, agruparPor);
        const grupo = grupos.get(chave) ?? {
            chave,
            rotulo,
            id_anuncio: idAnuncio,
            individual,
            faturamento: 0,
            custo: 0,
            tarifas_ml: 0,
            lucro: 0,
            itens_com_custo_ausente: 0,
            quantidade_vendida: 0,
            preco_medio_unitario: 0,
            total_anuncios: 0,
            possui_custo: false,
            custo_estimado: false,
            skus: [],
            imagem: null,
            ...(baldes ? { serie: baldes.inicios.map(() => ({ unidades: 0, faturamento: 0 })) } : {}),
        };

        if (baldes && grupo.serie) {
            const ponto = grupo.serie[baldes.indice(new Date(linha.data_venda))];
            if (ponto) {
                ponto.unidades += linha.quantidade_venda_item;
                ponto.faturamento += faturamentoDaLinha(linha);
            }
        }
        if (linha.imagem_anuncio) {
            const imagens = imagensDoGrupo.get(chave) ?? new Map<string, number>();
            imagens.set(linha.imagem_anuncio, (imagens.get(linha.imagem_anuncio) ?? 0) + linha.quantidade_venda_item);
            imagensDoGrupo.set(chave, imagens);
        }

        grupo.faturamento += faturamentoDaLinha(linha);
        grupo.custo += custoDaLinha(linha);
        grupo.tarifas_ml += tarifasMLDaLinha(linha);
        grupo.lucro += lucroDaLinha(linha);
        grupo.quantidade_vendida += linha.quantidade_venda_item;
        if (custoAusenteVisivel(linha)) grupo.itens_com_custo_ausente++;
        if (linha.custo_venda_item !== null) {
            grupo.possui_custo = true;
            if (!linha.id_produto) grupo.custo_estimado = true;
        }

        const anuncios = anunciosDoGrupo.get(chave) ?? new Set<number>();
        if (linha.id_anuncio !== null) anuncios.add(linha.id_anuncio);
        anunciosDoGrupo.set(chave, anuncios);

        if (linha.sku_produto) {
            const skus = skusDoGrupo.get(chave) ?? new Set<string>();
            skus.add(linha.sku_produto);
            skusDoGrupo.set(chave, skus);
        }

        grupos.set(chave, grupo);
    }

    return [...grupos.values()]
        .map((grupo) => ({
            ...grupo,
            faturamento: Number(grupo.faturamento.toFixed(2)),
            custo: Number(grupo.custo.toFixed(2)),
            tarifas_ml: Number(grupo.tarifas_ml.toFixed(2)),
            lucro: Number(grupo.lucro.toFixed(2)),
            preco_medio_unitario: grupo.quantidade_vendida
                ? Number((grupo.faturamento / grupo.quantidade_vendida).toFixed(2))
                : 0,
            total_anuncios: anunciosDoGrupo.get(grupo.chave)?.size ?? 0,
            skus: [...(skusDoGrupo.get(grupo.chave) ?? [])].sort(),
            imagem: [...(imagensDoGrupo.get(grupo.chave) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
            ...(grupo.serie
                ? { serie: grupo.serie.map((p) => ({ unidades: p.unidades, faturamento: Number(p.faturamento.toFixed(2)) })) }
                : {}),
        }))
        // Ordena por faturamento, não por lucro: sem custo gravado, o lucro
        // desses grupos seria igual ao faturamento — o que os jogaria para o topo por falta de dado
        // em vez de por desempenho.
        .sort((a, b) => b.faturamento - a.faturamento);
};

// ---------- Visão geral (#69) ----------

const dataLocal = (iso: string) => {
    const [ano, mes, dia] = iso.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
};

const inicioDoGrao = (data: Date, grao: GraoSerie) =>
    grao === "mes"
        ? new Date(data.getFullYear(), data.getMonth(), 1)
        : grao === "dia"
          ? new Date(data.getFullYear(), data.getMonth(), data.getDate())
          : new Date(data.getFullYear(), data.getMonth(), data.getDate(), data.getHours() - (data.getHours() % 2));

const avancarGrao = (data: Date, grao: GraoSerie) => {
    if (grao === "mes") data.setMonth(data.getMonth() + 1);
    else if (grao === "dia") data.setDate(data.getDate() + 1);
    else data.setHours(data.getHours() + 2);
};

const LIMITE_BALDES = 400;

// Pontos do gráfico do período: do início do filtro (ou da venda mais antiga, em "Todo o período")
// até o fim do filtro (ou hoje). `indice` devolve -1 para data fora do intervalo.
const montarBaldes = (filtros: FiltroFinanceiro, grao: GraoSerie, linhas: LinhaBase[]) => {
    const hoje = new Date();
    const maisAntiga = linhas.reduce(
        (min, l) => Math.min(min, new Date(l.data_venda).getTime()),
        hoje.getTime(),
    );
    const de = inicioDoGrao(filtros.data_de ? dataLocal(filtros.data_de) : new Date(maisAntiga), grao);
    const ateExclusivo = filtros.data_ate ? dataLocal(filtros.data_ate) : new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    ateExclusivo.setDate(ateExclusivo.getDate() + 1);

    const inicios: Date[] = [];
    for (const d = new Date(de); d < ateExclusivo && inicios.length < LIMITE_BALDES; avancarGrao(d, grao)) {
        inicios.push(new Date(d));
    }
    const posicao = new Map(inicios.map((d, i) => [d.getTime(), i]));
    return {
        de,
        ateExclusivo,
        inicios,
        indice: (data: Date) => posicao.get(inicioDoGrao(data, grao).getTime()) ?? -1,
    };
};

const formatarBalde = (data: Date) =>
    `${diaLocal(data)} ${String(data.getHours()).padStart(2, "0")}:${String(data.getMinutes()).padStart(2, "0")}`;

// Soma as linhas nos pontos. Vendas são pedidos distintos por ponto, não itens.
const somarNaSerie = (linhas: LinhaBase[], total: number, indice: (data: Date) => number): PontoSerie[] => {
    const pontos = Array.from({ length: total }, () => ({ faturamento: 0, vendas: new Set<number>(), unidades: 0, lucro: 0 }));
    for (const linha of linhas) {
        const ponto = pontos[indice(new Date(linha.data_venda))];
        if (!ponto) continue;
        ponto.faturamento += faturamentoDaLinha(linha);
        ponto.lucro += lucroDaLinha(linha);
        ponto.unidades += linha.quantidade_venda_item;
        ponto.vendas.add(linha.id_venda);
    }
    return pontos.map((p) => ({
        faturamento: Number(p.faturamento.toFixed(2)),
        vendas: p.vendas.size,
        unidades: p.unidades,
        lucro: Number(p.lucro.toFixed(2)),
    }));
};

const totaisDasLinhas = (linhas: LinhaBase[]): TotaisVisaoGeral => {
    const faturamento = linhas.reduce((soma, l) => soma + faturamentoDaLinha(l), 0);
    const lucro = linhas.reduce((soma, l) => soma + lucroDaLinha(l), 0);
    const vendas = new Set(linhas.map((l) => l.id_venda)).size;
    return {
        faturamento: Number(faturamento.toFixed(2)),
        vendas,
        unidades: linhas.reduce((soma, l) => soma + l.quantidade_venda_item, 0),
        lucro: Number(lucro.toFixed(2)),
        // Ticket é razão do período (faturamento ÷ vendas), não média dos tickets de cada ponto.
        ticket: vendas ? Number((faturamento / vendas).toFixed(2)) : 0,
    };
};

// Totais de um intervalo qualquer: é o que os alertas avaliam em cada janela.
export const totaisDoPeriodo = async (filtros: FiltroFinanceiro) => totaisDasLinhas(await buscarLinhasFinanceiro(filtros));

// Canceladas ainda não vistas: a que já teve a notificação de cancelamento ou estorno lida fica fora.
const buscarCanceladasNaoVistas = async (filtros: FiltroFinanceiro): Promise<number[]> => {
    const condicoes = ["v.status_venda = 'cancelado'"];
    const parametros: (string | number)[] = [];
    filtrarPeriodo("v.data_venda", filtros, condicoes, parametros);
    const linhas = (await db.query(
        `select v.id_venda from venda v
         where ${condicoes.join(" and ")}
           and not exists (
               select 1 from notificacao n
               where n.link_notificacao = concat('/financeiro/vendas/', v.id_venda)
                 and n.tipo_notificacao in ('venda_cancelada', 'estorno')
                 and n.lida_notificacao = true
           )`,
        parametros,
    )) as { id_venda: number }[];
    return linhas.map((l) => l.id_venda);
};

// Faturamento por UF de entrega, do maior para o menor; venda sem região fica com uf nula. Cada UF
// leva os itens vendidos, que a tela agrupa por categoria ao clicar no estado.
// shortcut: os itens vão todos na resposta; se o volume crescer muito, buscar só os da UF clicada.
const somarPorRegiao = (linhas: LinhaBase[]) => {
    const porUF = new Map<string | null, { faturamento: number; vendas: Set<number>; itens: ItemRegiao[] }>();
    for (const l of linhas) {
        const uf = l.estado_venda || null;
        const atual = porUF.get(uf) ?? { faturamento: 0, vendas: new Set<number>(), itens: [] };
        atual.faturamento += faturamentoDaLinha(l);
        atual.vendas.add(l.id_venda);
        atual.itens.push({
            id_venda: l.id_venda,
            cod_venda: l.cod_venda,
            data_venda: l.data_venda,
            titulo: l.titulo_anuncio ?? l.nome_produto ?? "Item sem título",
            categoria: l.nome_categoria,
            quantidade: l.quantidade_venda_item,
            faturamento: Number(faturamentoDaLinha(l).toFixed(2)),
        });
        porUF.set(uf, atual);
    }
    return [...porUF]
        .map(([uf, r]) => ({ uf, faturamento: Number(r.faturamento.toFixed(2)), vendas: r.vendas.size, itens: r.itens }))
        .sort((a, b) => b.faturamento - a.faturamento);
};

export const visaoGeralFinanceiro = async (filtros: FiltroFinanceiro, grao: GraoSerie): Promise<VisaoGeralFinanceiro> => {
    const [linhas, vendasCanceladas] = await Promise.all([
        buscarLinhasFinanceiro(filtros),
        buscarCanceladasNaoVistas(filtros),
    ]);
    const baldes = montarBaldes(filtros, grao, linhas);

    // Período anterior do mesmo tamanho, encostado no atual. Cada venda dele cai no ponto que ocupa
    // a mesma posição, deslocando a data pelo tamanho do período.
    let anterior: PontoSerie[] | null = null;
    let totaisAnterior: TotaisVisaoGeral | null = null;
    if (filtros.data_de) {
        const duracao = baldes.ateExclusivo.getTime() - baldes.de.getTime();
        const deAnterior = new Date(baldes.de.getTime() - duracao);
        const ateAnterior = new Date(baldes.de.getTime() - 1);
        const linhasAnteriores = await buscarLinhasFinanceiro({
            ...filtros,
            data_de: diaLocal(deAnterior),
            data_ate: diaLocal(ateAnterior),
        });
        // shortcut: no grão "mes" o deslocamento é em milissegundos e pode errar a borda do mês; só
        // vale para período personalizado longo, já que "Todo o período" não tem anterior.
        anterior = somarNaSerie(linhasAnteriores, baldes.inicios.length, (d) => baldes.indice(new Date(d.getTime() + duracao)));
        totaisAnterior = totaisDasLinhas(linhasAnteriores);
    }

    const origem = { mercado_livre: { faturamento: 0, vendas: 0 }, manual: { faturamento: 0, vendas: 0 } };
    for (const chave of ["mercado_livre", "manual"] as const) {
        const daOrigem = linhas.filter((l) => l.origem_venda === chave);
        origem[chave] = {
            faturamento: Number(daOrigem.reduce((soma, l) => soma + faturamentoDaLinha(l), 0).toFixed(2)),
            vendas: new Set(daOrigem.map((l) => l.id_venda)).size,
        };
    }

    return {
        grao,
        baldes: baldes.inicios.map(formatarBalde),
        atual: somarNaSerie(linhas, baldes.inicios.length, baldes.indice),
        anterior,
        totais: totaisDasLinhas(linhas),
        totais_anterior: totaisAnterior,
        origem,
        regioes: somarPorRegiao(linhas),
        atencao: {
            itens_com_custo_ausente: linhas.filter(custoAusenteVisivel).length,
            anuncios_sem_vinculo: [
                ...new Set(linhas.flatMap((l) => (l.id_anuncio !== null && !l.id_produto ? [l.id_anuncio] : []))),
            ],
            vendas_canceladas: vendasCanceladas,
        },
    };
};

type LinhaCompra = {
    id_entrada_estoque: number;
    origem_entrada_estoque: "NFE" | "MANUAL";
    chave_nfe_entrada_estoque: string | null;
    fornecedor_entrada_estoque: string;
    data_entrada_estoque: Date | string;
    observacao_entrada_estoque: string;
    id_entrada_estoque_item: number;
    id_produto: number;
    nome_produto: string | null;
    sku_produto: string | null;
    gtin_produto: string | null;
    ncm_produto: string | null;
    cest_produto: string | null;
    quantidade_entrada_estoque_item: number;
    custo_unitario_entrada_item: number;
};

const SELECT_COMPRA_ITENS = `
    select
        e.id_entrada_estoque, e.origem_entrada_estoque, e.chave_nfe_entrada_estoque,
        e.fornecedor_entrada_estoque, e.data_entrada_estoque, e.observacao_entrada_estoque,
        ei.id_entrada_estoque_item, ei.id_produto, ei.quantidade_entrada_estoque_item, ei.custo_unitario_entrada_item,
        p.nome_produto, p.sku_produto, p.gtin_produto, p.ncm_produto, p.cest_produto
    from entrada_estoque e
    join entrada_estoque_item ei on ei.id_entrada_estoque = e.id_entrada_estoque
    join produto p on p.id_produto = ei.id_produto
`;

const agruparLinhasEmCompras = (linhas: LinhaCompra[]): CompraDetalhe[] => {
    const compras = new Map<number, CompraDetalhe>();

    for (const linha of linhas) {
        if (!compras.has(linha.id_entrada_estoque)) {
            compras.set(linha.id_entrada_estoque, {
                id_entrada_estoque: linha.id_entrada_estoque,
                origem_entrada_estoque: linha.origem_entrada_estoque,
                chave_nfe_entrada_estoque: linha.chave_nfe_entrada_estoque,
                fornecedor_entrada_estoque: linha.fornecedor_entrada_estoque,
                data_entrada_estoque: linha.data_entrada_estoque,
                observacao_entrada_estoque: linha.observacao_entrada_estoque,
                valor_total_entrada: 0,
                itens: [],
            });
        }

        const compra = compras.get(linha.id_entrada_estoque)!;
        compra.itens.push({
            id_entrada_estoque_item: linha.id_entrada_estoque_item,
            id_produto: linha.id_produto,
            nome_produto: linha.nome_produto,
            sku_produto: linha.sku_produto,
            gtin_produto: linha.gtin_produto,
            ncm_produto: linha.ncm_produto,
            cest_produto: linha.cest_produto,
            quantidade_entrada_estoque_item: linha.quantidade_entrada_estoque_item,
            custo_unitario_entrada_item: linha.custo_unitario_entrada_item,
        });
        compra.valor_total_entrada = Number(
            (compra.valor_total_entrada + linha.quantidade_entrada_estoque_item * linha.custo_unitario_entrada_item).toFixed(2),
        );
    }

    return [...compras.values()];
};

// Aba "Compras" do financeiro: gastos da empresa vindos da entrada de estoque (NF-e ou cadastro
// manual em Produtos) — o outro lado do fluxo de caixa, ao lado das vendas.
export const listarCompras = async (filtros: FiltroCompras): Promise<CompraDetalhe[]> => {
    const condicoes: string[] = [];
    const parametros: (string | number)[] = [];

    filtrarPeriodo("e.data_entrada_estoque", filtros, condicoes, parametros);
    if (filtros.id_produto) {
        condicoes.push("ei.id_produto = ?");
        parametros.push(filtros.id_produto);
    }
    if (filtros.busca?.trim()) {
        const termo = termoLike(filtros.busca.trim());
        condicoes.push(
            "(e.fornecedor_entrada_estoque like ? or e.chave_nfe_entrada_estoque like ? or p.nome_produto like ? or p.sku_produto like ?)",
        );
        parametros.push(termo, termo, termo, termo);
    }

    const where = condicoes.length ? `where ${condicoes.join(" and ")}` : "";

    const linhas = (await db.query(
        `${SELECT_COMPRA_ITENS} ${where} order by e.data_entrada_estoque desc, e.id_entrada_estoque desc`,
        parametros,
    )) as LinhaCompra[];

    return agruparLinhasEmCompras(linhas);
};

export const buscarCompraDetalhe = async (id: number | string): Promise<CompraDetalhe> => {
    const linhas = (await db.query(
        `${SELECT_COMPRA_ITENS} where e.id_entrada_estoque = ?`,
        [id],
    )) as LinhaCompra[];

    if (!linhas[0]) {
        throw { status: 404, message: "Compra não encontrada" } as ErroController;
    }

    return agruparLinhasEmCompras(linhas)[0];
};

// Itens com custo ausente, para a tela sinalizar (não ocultar) dados incompletos — #25/#26. São a
// matéria-prima do modal de custos: cada um vira uma linha selecionável que vai receber uma regra
// (custo zero ou lucro alvo) ou, melhor ainda, o vínculo do anúncio com um produto do sistema.
export const custosAusentesFinanceiro = async (filtros: FiltroFinanceiro): Promise<ItemCustoAusente[]> => {
    const linhas = await buscarLinhasFinanceiro(filtros);

    // Só item de anúncio: o modal resolve por anúncio, e item de venda manual sempre nasce com o
    // custo do produto (custo_produto é not null).
    type LinhaDeAnuncio = LinhaBase & { id_anuncio: number; id_anuncio_item: number; codigo_anuncio_item: string; titulo_anuncio: string; tipo_anuncio: "classico" | "premium" };
    return linhas
        .filter((linha): linha is LinhaDeAnuncio => linha.custo_venda_item === null && linha.id_anuncio !== null)
        .map((linha) => ({
            id_venda_item: linha.id_venda_item,
            id_venda: linha.id_venda,
            cod_venda: linha.cod_venda,
            data_venda: linha.data_venda,
            id_anuncio: linha.id_anuncio,
            id_anuncio_item: linha.id_anuncio_item,
            codigo_anuncio_item: linha.codigo_anuncio_item,
            tipo_anuncio: linha.tipo_anuncio,
            id_categoria: linha.id_categoria,
            titulo_anuncio: linha.titulo_anuncio,
            nome_produto: linha.nome_produto,
            quantidade_venda_item: linha.quantidade_venda_item,
            valor_venda_item: linha.valor_venda_item,
        }));
};

// Custo por unidade que a regra atribui a uma venda. A conta do lucro alvo é
//
//     custo = valor / (1 + percentual/100) - tarifa
//
// ou seja, do preço de venda tira-se o lucro desejado e a tarifa que o ML cobrou; o que sobra é o
// que a peça teria custado para aquele lucro se realizar. Quando a tarifa não pôde ser consultada,
// ou quando descontá-la levaria o custo abaixo de zero (item barato com tarifa alta), a tarifa sai
// da conta em vez de zerar o custo: um custo menor do que o real subestima o lucro, enquanto um
// custo zero o infla — e inflar é o erro que este modal existe para corrigir.
const custoUnitarioPelaRegra = (
    valorUnitario: number,
    regra: RegraCustoEstimado,
    tarifa: number | null,
): number => {
    if (regra.tipo === "zero") return 0;

    const semTarifa = valorUnitario / (1 + regra.percentual / 100);
    if (tarifa === null) return Number(semTarifa.toFixed(2));

    const comTarifa = semTarifa - tarifa;
    return Number((comTarifa > 0 ? comTarifa : semTarifa).toFixed(2));
};

// Preenche o custo das vendas escolhidas no modal de custos ausentes e para de cobrar o vínculo
// desses anúncios (ignorar_custo_anuncio_item), porque a decisão já foi tomada: o custo daquele
// anúncio é estimado. As vendas futuras dele nascem sem custo e não voltam a aparecer no aviso —
// a tela as identifica como estimadas por não terem produto vinculado, e o caminho definitivo
// continua sendo vincular o anúncio a um produto do sistema.
export const aplicarCustoEstimado = async (
    idsVendaItem: number[],
    regra: RegraCustoEstimado,
): Promise<{ aplicados: number; semTarifa: number }> => {
    if (!Array.isArray(idsVendaItem) || idsVendaItem.length === 0) {
        throw { status: 400, message: "Selecione ao menos uma venda" } as ErroController;
    }
    if (regra.tipo === "lucro" && !(regra.percentual > 0)) {
        throw { status: 400, message: "Informe um percentual de lucro maior que zero" } as ErroController;
    }

    const linhas = (await db.query(
        `select vi.id_venda_item, vi.valor_venda_item, vi.quantidade_venda_item, vi.tarifa_venda_item,
                ai.id_anuncio_item, a.tipo_anuncio, p.id_categoria
         from venda_item vi
         join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
         join anuncio a on a.id_anuncio = ai.id_anuncio
         left join produto p on p.id_produto = ai.id_produto
         where vi.id_venda_item in (?) and vi.custo_venda_item is null`,
        [idsVendaItem],
    )) as {
        id_venda_item: number;
        valor_venda_item: number;
        quantidade_venda_item: number;
        tarifa_venda_item: number | null;
        id_anuncio_item: number;
        tipo_anuncio: "classico" | "premium";
        id_categoria: number | null;
    }[];

    if (linhas.length === 0) {
        throw { status: 404, message: "Nenhuma das vendas selecionadas está sem custo" } as ErroController;
    }

    // A tarifa que o pedido trouxe vale mais que a de hoje; só as linhas sem ela consultam o ML, de
    // uma vez só. Falha aqui não derruba a aplicação: cai no caminho sem tarifa, que é o combinado.
    let tarifas = new Map<string, number>();
    const semTarifaGravada = linhas.filter((linha) => linha.tarifa_venda_item === null);
    if (regra.tipo === "lucro" && semTarifaGravada.length) {
        try {
            const consultadas = await consultarTarifasEmLote(
                semTarifaGravada.map((linha) => ({
                    preco: linha.valor_venda_item,
                    tipo_anuncio: linha.tipo_anuncio,
                    id_categoria: linha.id_categoria,
                })),
            );
            tarifas = new Map(consultadas.map((t) => [t.chave, t.tarifa]));
        } catch (erro) {
            console.error("Tarifa do ML indisponível ao estimar custo; seguindo sem descontá-la:", erro);
        }
    }

    let semTarifa = 0;

    for (const linha of linhas) {
        const chave = `${linha.valor_venda_item}|${linha.tipo_anuncio}|${linha.id_categoria ?? ""}`;
        const tarifaGravada = linha.tarifa_venda_item !== null ? linha.tarifa_venda_item / linha.quantidade_venda_item : null;
        const tarifa = regra.tipo === "lucro" ? tarifaGravada ?? tarifas.get(chave) ?? null : null;
        if (regra.tipo === "lucro" && tarifa === null) semTarifa++;

        const unitario = custoUnitarioPelaRegra(linha.valor_venda_item, regra, tarifa);

        // custo_venda_item é o custo da LINHA, não o unitário — mesma convenção de
        // aplicarBaixaEstoque em services/vendas.ts, que grava custo_produto * quantidade.
        await db.query("update venda_item set custo_venda_item = ? where id_venda_item = ?", [
            Number((unitario * linha.quantidade_venda_item).toFixed(2)),
            linha.id_venda_item,
        ]);
    }

    const idsAnuncioItem = [...new Set(linhas.map((linha) => linha.id_anuncio_item))];
    await db.query(
        "update anuncio_item set ignorar_custo_anuncio_item = true where id_anuncio_item in (?)",
        [idsAnuncioItem],
    );

    return { aplicados: linhas.length, semTarifa };
};

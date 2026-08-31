import { db } from "../utils/banco.js";
import { AgrupamentoLucro, FiltroFinanceiro, ItemCustoAusente, LinhaRankingLucro, ResumoFinanceiro } from "../models/financeiro.js";

type LinhaBase = {
    id_venda: number;
    cod_venda: string;
    data_venda: Date | string;
    valor_venda_item: number;
    quantidade_venda_item: number;
    custo_venda_item: number | null;
    codigo_anuncio_item: string;
    id_anuncio: number;
    codigo_anuncio: string;
    titulo_anuncio: string;
    id_produto: number | null;
    nome_produto: string | null;
    id_familia: number | null;
    nome_familia: string | null;
};

// Base de todo o módulo financeiro: uma linha por item vendido, só de vendas "pago" (venda
// cancelada é ignorada no financeiro, conforme #25 — "Venda cancelada deve ser ignorada ou abatida
// conforme status salvo"; hoje o comportamento adotado é ignorar).
const buscarLinhasFinanceiro = async (filtros: FiltroFinanceiro): Promise<LinhaBase[]> => {
    const condicoes = ["v.status_venda = 'pago'"];
    const parametros: (string | number)[] = [];

    if (filtros.data_de) {
        condicoes.push("v.data_venda >= ?");
        parametros.push(filtros.data_de);
    }
    if (filtros.data_ate) {
        condicoes.push("v.data_venda <= ?");
        parametros.push(filtros.data_ate);
    }
    if (filtros.id_anuncio) {
        condicoes.push("a.id_anuncio = ?");
        parametros.push(filtros.id_anuncio);
    }
    if (filtros.id_produto) {
        condicoes.push("ai.id_produto = ?");
        parametros.push(filtros.id_produto);
    }
    if (filtros.id_familia) {
        condicoes.push("p.id_familia = ?");
        parametros.push(filtros.id_familia);
    }

    return (await db.query(
        `select
            v.id_venda, v.cod_venda, v.data_venda,
            vi.valor_venda_item, vi.quantidade_venda_item, vi.custo_venda_item,
            ai.codigo_anuncio_item, ai.id_produto,
            a.id_anuncio, a.codigo_anuncio, a.titulo_anuncio,
            p.nome_produto, p.id_familia,
            f.nome_familia
         from venda v
         join venda_item vi on vi.id_venda = v.id_venda
         join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
         join anuncio a on a.id_anuncio = ai.id_anuncio
         left join produto p on p.id_produto = ai.id_produto
         left join familia f on f.id_familia = p.id_familia
         where ${condicoes.join(" and ")}
         order by v.data_venda desc`,
        parametros,
    )) as LinhaBase[];
};

const faturamentoDaLinha = (linha: LinhaBase) => linha.valor_venda_item * linha.quantidade_venda_item;
const custoDaLinha = (linha: LinhaBase) => linha.custo_venda_item ?? 0;

export const resumoFinanceiro = async (filtros: FiltroFinanceiro): Promise<ResumoFinanceiro> => {
    const linhas = await buscarLinhasFinanceiro(filtros);

    const faturamento = linhas.reduce((soma, linha) => soma + faturamentoDaLinha(linha), 0);
    const custo = linhas.reduce((soma, linha) => soma + custoDaLinha(linha), 0);
    const totalVendas = new Set(linhas.map((linha) => linha.id_venda)).size;
    const itensComCustoAusente = linhas.filter((linha) => linha.custo_venda_item === null).length;

    return {
        faturamento: Number(faturamento.toFixed(2)),
        custo: Number(custo.toFixed(2)),
        lucro: Number((faturamento - custo).toFixed(2)),
        total_vendas: totalVendas,
        itens_com_custo_ausente: itensComCustoAusente,
    };
};

// Chave/rótulo de agrupamento por linha, conforme #25 ("por produto, família, anúncio e período").
const chaveRotulo = (linha: LinhaBase, agruparPor: AgrupamentoLucro): { chave: string; rotulo: string } => {
    const data = new Date(linha.data_venda);

    switch (agruparPor) {
        case "produto":
            return {
                chave: linha.id_produto ? String(linha.id_produto) : "sem-produto",
                rotulo: linha.nome_produto ?? "Sem produto vinculado",
            };
        case "familia":
            return {
                chave: linha.id_familia ? String(linha.id_familia) : "sem-familia",
                rotulo: linha.nome_familia ?? "Sem família",
            };
        case "anuncio":
            return { chave: String(linha.id_anuncio), rotulo: linha.titulo_anuncio };
        case "semana": {
            // Segunda-feira da semana da venda, como chave estável para agrupar.
            const inicioSemana = new Date(data);
            const diaSemana = (inicioSemana.getDay() + 6) % 7; // 0 = segunda
            inicioSemana.setDate(inicioSemana.getDate() - diaSemana);
            const chave = inicioSemana.toISOString().slice(0, 10);
            return { chave, rotulo: `Semana de ${chave}` };
        }
        case "mes": {
            const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
            return { chave, rotulo: chave };
        }
        case "dia":
        default: {
            const chave = data.toISOString().slice(0, 10);
            return { chave, rotulo: chave };
        }
    }
};

export const lucroPorAgrupamento = async (
    filtros: FiltroFinanceiro,
    agruparPor: AgrupamentoLucro,
): Promise<LinhaRankingLucro[]> => {
    const linhas = await buscarLinhasFinanceiro(filtros);
    const grupos = new Map<string, LinhaRankingLucro>();

    for (const linha of linhas) {
        const { chave, rotulo } = chaveRotulo(linha, agruparPor);
        const grupo = grupos.get(chave) ?? {
            chave,
            rotulo,
            faturamento: 0,
            custo: 0,
            lucro: 0,
            itens_com_custo_ausente: 0,
        };

        grupo.faturamento += faturamentoDaLinha(linha);
        grupo.custo += custoDaLinha(linha);
        grupo.lucro = grupo.faturamento - grupo.custo;
        if (linha.custo_venda_item === null) grupo.itens_com_custo_ausente++;

        grupos.set(chave, grupo);
    }

    return [...grupos.values()]
        .map((grupo) => ({
            ...grupo,
            faturamento: Number(grupo.faturamento.toFixed(2)),
            custo: Number(grupo.custo.toFixed(2)),
            lucro: Number(grupo.lucro.toFixed(2)),
        }))
        .sort((a, b) => b.lucro - a.lucro);
};

// Itens com custo ausente, para a tela sinalizar (não ocultar) dados incompletos — #25/#26.
export const custosAusentesFinanceiro = async (filtros: FiltroFinanceiro): Promise<ItemCustoAusente[]> => {
    const linhas = await buscarLinhasFinanceiro(filtros);

    return linhas
        .filter((linha) => linha.custo_venda_item === null)
        .map((linha) => ({
            id_venda: linha.id_venda,
            cod_venda: linha.cod_venda,
            data_venda: linha.data_venda,
            codigo_anuncio_item: linha.codigo_anuncio_item,
            nome_produto: linha.nome_produto,
            quantidade_venda_item: linha.quantidade_venda_item,
            valor_venda_item: linha.valor_venda_item,
        }));
};

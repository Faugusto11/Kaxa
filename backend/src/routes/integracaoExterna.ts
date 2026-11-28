import { Request, Response, Router } from "express";
import { descreverTokenAtual } from "../controllers/tokensIntegracao.js";
import { exigirEscopo, exigirTokenIntegracao, limitarEAuditarToken, obterTokenIntegracao } from "../middlewares/tokenIntegracao.js";
import { tokenPermite } from "../services/tokensIntegracao.js";
import { buscarAnuncioDetalhe, listarAnunciosLocais } from "../services/anuncios.js";
import { buscarVendaDetalhe, listarVendas } from "../services/vendas.js";
import { buscarCompraDetalhe, custosAusentesFinanceiro, lancamentosFinanceiro, listarCompras, lucroPorAgrupamento, resumoFinanceiro } from "../services/financeiro.js";
import { AgrupamentoLucro, CompraDetalhe } from "../models/financeiro.js";
import { DominioIntegracao } from "../models/tokensIntegracao.js";
import { VendaDetalhe } from "../models/vendas.js";
import { ErroController } from "../models/utils.js";
import { db, termoLike } from "../utils/banco.js";
import { openapiIntegracaoV1 } from "../openapi/integracaoV1.js";
import { filtrarPeriodo } from "../utils/periodo.js";
import { coberturaEstoque, desempenhoAnuncios, simularPrecoAnuncio, SITUACOES_COBERTURA, visitasDiariasAnuncio } from "../services/analisesIntegracao.js";

// API para consumo externo (cliente de IA por um adaptador OpenAPI→MCP, integradores), autenticada
// só por token de integração (#46) — nunca pelo cookie de sessão. Superfície da #47: só leitura,
// paginada, com contrato próprio (não é o da tela) descrito em openapi/integracaoV1.ts. Rota nova
// entra aqui E no documento OpenAPI.
const route = Router();

// A spec descreve a forma da API, não expõe dado: pública, antes do middleware de token.
route.get("/openapi.json", (req, res) => res.json(openapiIntegracaoV1));

route.use(exigirTokenIntegracao, limitarEAuditarToken);

route.get("/token", descreverTokenAtual);

// Formato único de erro. Nunca "SESSAO_INVALIDA": esse código derruba a sessão no frontend.
const responder = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
    try {
        res.json(await fn(req, res));
    } catch (error) {
        const erro = error as ErroController;
        if (!erro?.status) console.error("Erro na API de integração:", error);
        const status = erro?.status || 500;
        res.status(status).json({
            error: erro?.status ? erro.message : "Erro interno",
            codigo: status === 404 ? "NAO_ENCONTRADO" : status < 500 ? "REQUISICAO_INVALIDA" : "ERRO_INTERNO",
        });
    }
};

// Paginação obrigatória, com teto mesmo sem parâmetro: a resposta vai para a janela de contexto de
// um modelo.
// shortcut: fatia em memória o que os services já devolvem inteiro; trocar por LIMIT no SQL quando
// alguma lista passar de alguns milhares de linhas.
const TETO_POR_PAGINA = 100;
const paginar = <T>(lista: T[], req: Request) => {
    const pagina = Math.max(1, Math.floor(Number(req.query.pagina)) || 1);
    const porPagina = Math.min(TETO_POR_PAGINA, Math.max(1, Math.floor(Number(req.query.por_pagina)) || 25));
    return {
        dados: lista.slice((pagina - 1) * porPagina, pagina * porPagina),
        paginacao: { pagina, por_pagina: porPagina, total: lista.length },
    };
};

const texto = (valor: unknown) => (typeof valor === "string" && valor.trim() ? valor.trim() : undefined);
const inteiro = (valor: unknown) => (Number.isInteger(Number(valor)) && Number(valor) > 0 ? Number(valor) : undefined);
const idDaRota = (req: Request) => {
    const id = inteiro(req.params.id);
    if (!id) throw { status: 400, message: "id inválido" } as ErroController;
    return id;
};
const pode = (res: Response, dominio: DominioIntegracao) => tokenPermite(obterTokenIntegracao(res), dominio, "leitura");

// ======================= CATÁLOGO =======================

// Estoque e custo são áreas à parte: só aparecem para o token que as tem.
const selectProdutos = (res: Response) => `
    select p.id_produto, p.sku_produto, p.nome_produto, p.gtin_produto,
           p.id_categoria, c.nome_categoria, p.id_familia, f.nome_familia
           ${pode(res, "estoque") ? ", p.quantidade_produto" : ""}
           ${pode(res, "custos") ? ", p.custo_produto" : ""}
    from produto p
    join categoria c on c.id_categoria = p.id_categoria
    left join familia f on f.id_familia = p.id_familia`;

route.get("/produtos", exigirEscopo("produtos", "leitura"), responder(async (req, res) => {
    const condicoes: string[] = [];
    const parametros: (string | number)[] = [];
    const busca = texto(req.query.busca);
    if (busca) {
        condicoes.push("(p.nome_produto like ? or p.sku_produto like ? or p.gtin_produto like ?)");
        parametros.push(termoLike(busca), termoLike(busca), termoLike(busca));
    }
    for (const coluna of ["id_categoria", "id_familia"] as const) {
        const id = inteiro(req.query[coluna]);
        if (id) {
            condicoes.push(`p.${coluna} = ?`);
            parametros.push(id);
        }
    }
    const linhas = (await db.query(
        `${selectProdutos(res)} ${condicoes.length ? `where ${condicoes.join(" and ")}` : ""} order by p.nome_produto`,
        parametros,
    )) as unknown[];
    return paginar(linhas, req);
}));

route.get("/produtos/:id", exigirEscopo("produtos", "leitura"), responder(async (req, res) => {
    const [produto] = (await db.query(`${selectProdutos(res)} where p.id_produto = ?`, [idDaRota(req)])) as unknown[];
    if (!produto) throw { status: 404, message: "Produto não encontrado" } as ErroController;
    return produto;
}));

route.get("/categorias", exigirEscopo("categorias", "leitura"), responder(async (req) =>
    paginar((await db.query(
        `select id_categoria, nome_categoria, codigo_categoria_ml from categoria order by nome_categoria`,
    )) as unknown[], req),
));

route.get("/familias", exigirEscopo("familias", "leitura"), responder(async (req) =>
    paginar((await db.query(
        `select f.id_familia, f.nome_familia, count(p.id_produto) as total_produtos
         from familia f left join produto p on p.id_familia = f.id_familia
         group by f.id_familia order by f.nome_familia`,
    )) as unknown[], req),
));

// ======================= ANÚNCIOS =======================

const STATUS_ANUNCIO = ["rascunho", "ativo", "pausado", "em_analise", "encerrado"];

route.get("/anuncios", exigirEscopo("anuncios", "leitura"), responder(async (req) => {
    const status = texto(req.query.status);
    if (status && !STATUS_ANUNCIO.includes(status)) {
        throw { status: 400, message: `status deve ser um de: ${STATUS_ANUNCIO.join(", ")}` } as ErroController;
    }
    const busca = texto(req.query.busca)?.toLowerCase();
    const anuncios = (await listarAnunciosLocais())
        .filter((a) => (!status || a.status_anuncio === status) && (!busca || a.titulo_anuncio.toLowerCase().includes(busca)))
        // Recorte enxuto e sem custo/margem (área "custos"); o detalhe traz as variações.
        .map((a) => ({
            id_anuncio: a.id_anuncio,
            codigo_anuncio: a.codigo_anuncio,
            titulo_anuncio: a.titulo_anuncio,
            tipo_anuncio: a.tipo_anuncio,
            status_anuncio: a.status_anuncio,
            permalink_anuncio: a.permalink_anuncio,
            preco_minimo: a.preco_minimo,
            preco_maximo: a.preco_maximo,
            quantidade_total: a.quantidade_total,
            total_variacoes: a.total_variacoes,
        }));
    return paginar(anuncios, req);
}));

// Antes de /anuncios/:id, senão "desempenho" vira id.
// Janela das análises em dias: padrão 30, até 90 (o ML guarda pouco histórico de visitas por dia).
const diasDaJanela = (req: Request) => Math.min(90, inteiro(req.query.dias) ?? 30);

route.get("/anuncios/desempenho", exigirEscopo("anuncios", "leitura"), exigirEscopo("vendas", "leitura"), responder(async (req) => {
    const { periodo, anuncios } = await desempenhoAnuncios(diasDaJanela(req));
    return { periodo, ...paginar(anuncios, req) };
}));

route.get("/anuncios/:id", exigirEscopo("anuncios", "leitura"), responder(async (req, res) => {
    const anuncio = await buscarAnuncioDetalhe(idDaRota(req));
    // Produto local de cada variação (SKU e, conforme o token, estoque e custo), para comparar o
    // anunciado com o que há na loja. SKU e nome são da área produtos: sem ela, não vem.
    const ids = pode(res, "produtos")
        ? [...new Set(anuncio.itens.map((i) => i.id_produto).filter((id): id is number => !!id))]
        : [];
    const produtos = ids.length
        ? ((await db.query(`${selectProdutos(res)} where p.id_produto in (?)`, [ids])) as { id_produto: number }[])
        : [];
    return {
        ...anuncio,
        // Só a URL de cada foto: id e ordem internos não servem a quem integra.
        itens: anuncio.itens.map(({ imagens, ...item }) => ({
            ...item,
            imagens: (imagens ?? []).map((i) => i.url_imagem),
            produto_local: produtos.find((p) => p.id_produto === item.id_produto) ?? null,
        })),
    };
}));

// ======================= VENDAS =======================

// Nome e apelido do comprador nunca saem por aqui, nem com todas as áreas: são dado pessoal (LGPD) e a
// resposta pode ir para um provedor de IA. Cidade/UF ficam, servem ao relatório por região.
const paraIntegracao = ({ nome_comprador_venda: _nome, apelido_comprador_venda: _apelido, ...venda }: VendaDetalhe, res: Response) =>
    pode(res, "custos") ? venda : { ...venda, itens: venda.itens.map(({ custo_venda_item: _custo, ...item }) => item) };

route.get("/vendas", exigirEscopo("vendas", "leitura"), responder(async (req, res) => {
    const status = texto(req.query.status);
    const origem = texto(req.query.origem);
    const vendas = await listarVendas({
        data_de: texto(req.query.data_de),
        data_ate: texto(req.query.data_ate),
        status: status === "pago" || status === "cancelado" ? status : undefined,
        origem: origem === "mercado_livre" || origem === "manual" ? origem : undefined,
        id_anuncio: inteiro(req.query.id_anuncio),
        id_produto: inteiro(req.query.id_produto),
        busca: texto(req.query.busca),
        buscaSemComprador: true,
    });
    const pagina = paginar(vendas, req);
    return { ...pagina, dados: pagina.dados.map((v) => paraIntegracao(v, res)) };
}));

route.get("/vendas/:id", exigirEscopo("vendas", "leitura"), responder(async (req, res) =>
    paraIntegracao(await buscarVendaDetalhe(idDaRota(req)), res),
));

// ======================= FINANCEIRO =======================

const filtrosFinanceiro = (req: Request) => ({
    data_de: texto(req.query.data_de),
    data_ate: texto(req.query.data_ate),
    id_anuncio: inteiro(req.query.id_anuncio),
    id_familia: inteiro(req.query.id_familia),
    id_produto: inteiro(req.query.id_produto),
});

// Custo e lucro são a área "custos": resumo e lucro (lucro = faturamento - custo) exigem as duas.
const exigirCustos = exigirEscopo("custos", "leitura");

route.get("/financeiro/resumo", exigirEscopo("financeiro", "leitura"), exigirCustos, responder((req) => resumoFinanceiro(filtrosFinanceiro(req))));

const AGRUPAMENTOS: AgrupamentoLucro[] = ["produto", "familia", "anuncio", "categoria", "dia", "semana", "mes"];

route.get("/financeiro/lucro", exigirEscopo("financeiro", "leitura"), exigirCustos, responder(async (req) => {
    const agruparPor = (texto(req.query.agrupar_por) ?? "produto") as AgrupamentoLucro;
    if (!AGRUPAMENTOS.includes(agruparPor)) {
        throw { status: 400, message: `agrupar_por deve ser um de: ${AGRUPAMENTOS.join(", ")}` } as ErroController;
    }
    return paginar(await lucroPorAgrupamento(filtrosFinanceiro(req), agruparPor), req);
}));

route.get("/financeiro/custos", exigirEscopo("financeiro", "leitura"), responder(async (req) =>
    paginar(await custosAusentesFinanceiro(filtrosFinanceiro(req)), req),
));

route.get("/financeiro/lancamentos", exigirEscopo("financeiro", "leitura"), exigirCustos, responder(async (req) =>
    paginar(await lancamentosFinanceiro(filtrosFinanceiro(req)), req),
));

// Onde se vende: só UF e cidade de entrega, que é o que o pedido guarda; nada de endereço ou CEP.
route.get("/financeiro/regioes", exigirEscopo("financeiro", "leitura"), responder(async (req) => {
    const condicoes = ["status_venda = 'pago'"];
    const parametros: (string | number)[] = [];
    filtrarPeriodo("data_venda", filtrosFinanceiro(req), condicoes, parametros);
    const linhas = (await db.query(
        `select estado_venda as uf, cidade_venda as cidade, count(*) as vendas, sum(valor_total_venda) as faturamento
         from venda where ${condicoes.join(" and ")}
         group by estado_venda, cidade_venda order by faturamento desc`,
        parametros,
    )) as { uf: string | null; cidade: string | null; vendas: bigint | number; faturamento: number }[];
    return paginar(linhas.map((l) => ({ ...l, vendas: Number(l.vendas), faturamento: Number(l.faturamento) })), req);
}));

// ======================= COMPRAS =======================

// Entradas de estoque sem fornecedor, chave da NF-e (traz o CNPJ/CPF de quem emitiu) e observação
// (texto livre): o fornecedor pode ser pessoa física. Custo só com a área custos.
const compraParaIntegracao = (
    { fornecedor_entrada_estoque: _f, chave_nfe_entrada_estoque: _c, observacao_entrada_estoque: _o, ...compra }: CompraDetalhe,
    res: Response,
) =>
    pode(res, "custos")
        ? compra
        : { ...compra, valor_total_entrada: undefined, itens: compra.itens.map(({ custo_unitario_entrada_item: _u, ...item }) => item) };

route.get("/compras", exigirEscopo("compras", "leitura"), responder(async (req, res) => {
    const compras = await listarCompras({
        data_de: texto(req.query.data_de),
        data_ate: texto(req.query.data_ate),
        id_produto: inteiro(req.query.id_produto),
    });
    const pagina = paginar(compras, req);
    return { ...pagina, dados: pagina.dados.map((c) => compraParaIntegracao(c, res)) };
}));

route.get("/compras/:id", exigirEscopo("compras", "leitura"), responder(async (req, res) =>
    compraParaIntegracao(await buscarCompraDetalhe(idDaRota(req)), res),
));

// ======================= ANÁLISES =======================

route.get("/anuncios/:id/visitas", exigirEscopo("anuncios", "leitura"), exigirEscopo("vendas", "leitura"), responder(async (req) =>
    visitasDiariasAnuncio(idDaRota(req), diasDaJanela(req)),
));

route.get("/anuncios/:id/simulacao", exigirEscopo("anuncios", "leitura"), exigirCustos, responder(async (req) => {
    const preco = Number(req.query.preco);
    if (!Number.isFinite(preco) || preco <= 0) throw { status: 400, message: "preco deve ser um número maior que zero" } as ErroController;
    return simularPrecoAnuncio(idDaRota(req), preco);
}));

route.get("/estoque/cobertura", exigirEscopo("produtos", "leitura"), exigirEscopo("estoque", "leitura"), responder(async (req, res) => {
    const situacao = texto(req.query.situacao);
    if (situacao && !(SITUACOES_COBERTURA as readonly string[]).includes(situacao)) {
        throw { status: 400, message: `situacao deve ser uma de: ${SITUACOES_COBERTURA.join(", ")}` } as ErroController;
    }
    const produtos = await coberturaEstoque(diasDaJanela(req), pode(res, "custos"));
    return paginar(situacao ? produtos.filter((p) => p.situacao === situacao) : produtos, req);
}));

export default route;

import { Request, RequestHandler, Response, Router } from "express";
import { descreverTokenAtual } from "../controllers/tokensIntegracao.js";
import { exigirOperacao, exigirTokenIntegracao, limitarEAuditarToken, obterTokenIntegracao } from "../middlewares/tokenIntegracao.js";
import { tokenPermite } from "../services/tokensIntegracao.js";
import { buscarAnuncioDetalhe, listarAnunciosLocais } from "../services/anuncios.js";
import { buscarVendaDetalhe, listarVendas } from "../services/vendas.js";
import { buscarCompraDetalhe, custosAusentesFinanceiro, lancamentosFinanceiro, listarCompras, lucroPorAgrupamento, resumoFinanceiro } from "../services/financeiro.js";
import { AgrupamentoLucro, CompraDetalhe } from "../models/financeiro.js";
import { DominioIntegracao } from "../models/tokensIntegracao.js";
import { DadosVendaManual, VendaDetalhe } from "../models/vendas.js";
import { ErroController } from "../models/utils.js";
import { db, termoLike } from "../utils/banco.js";
import { openapiDoToken } from "../openapi/integracaoV1.js";
import { exigirMercadoLivreConectado } from "../middlewares/mercadoLivre.js";
import {
    atualizarDadosParaAnuncio, buscarAtributosProdutoML, CAMPOS_EMBALAGEM, serviceCadastrarProdutoManual, validarValoresDeLista,
} from "../services/produtos.js";
import { cancelarVendaManual, consultarDocumentosVenda, editarVendaManual, registrarVendaManual } from "../services/vendas.js";
import { verificarAlertas } from "../services/alertas.js";
import { ProductModel } from "../models/produtos.js";
import * as produtos from "../controllers/produtos.js";
import * as categorias from "../controllers/categorias.js";
import * as familias from "../controllers/familias.js";
import * as anuncios from "../controllers/anuncios.js";
import * as vendas from "../controllers/vendas.js";
import { filtrarPeriodo } from "../utils/periodo.js";
import { coberturaEstoque, desempenhoAnuncios, simularPrecoAnuncio, SITUACOES_COBERTURA, visitasDiariasAnuncio } from "../services/analisesIntegracao.js";

// API para consumo externo (cliente de IA por um adaptador OpenAPI→MCP, integradores), autenticada
// só por token de integração (#46) — nunca pelo cookie de sessão. Contrato próprio (não é o da tela),
// descrito em openapi/integracaoV1.ts. Rota nova entra aqui, no documento OpenAPI E em
// escoposIntegracaoV1.ts. Ficam de fora de propósito: tokens, senha, conexão do Mercado Livre, envio
// de arquivo, entrada por NF-e e campanhas (desligadas).
const route = Router();

route.use(exigirTokenIntegracao, limitarEAuditarToken);

// Só as operações que este token alcança: sem token não há lista, e um token de leitura não fica
// sabendo dos comandos de escrita.
route.get("/openapi.json", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json(openapiDoToken(obterTokenIntegracao(res)));
});

route.get("/token", descreverTokenAtual);

// Formato único de erro. Nunca "SESSAO_INVALIDA": esse código derruba a sessão no frontend.
const corpoDeErro = (status: number, mensagem?: string, detalhes?: unknown) => ({
    error: status < 500 || status === 502 ? mensagem || "Erro" : "Erro interno",
    codigo: status === 404 ? "NAO_ENCONTRADO" : status < 500 ? "REQUISICAO_INVALIDA" : "ERRO_INTERNO",
    ...(detalhes && status < 500 ? { details: detalhes } : {}),
});

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;
    if (!erro?.status) console.error("Erro na API de integração:", error);
    const status = erro?.status || 500;
    res.status(status).json(corpoDeErro(status, erro?.message));
};

const responder = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
    try {
        res.json(await fn(req, res));
    } catch (error) {
        responderErro(res, error);
    }
};

// Conferência antes do handler, com o mesmo formato de erro.
const responderAntes = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler => async (req, res, next) => {
    try {
        await fn(req, res);
    } catch (error) {
        return responderErro(res, error);
    }
    next();
};

// Reaproveita o controller da tela com o formato de erro daqui. O 401 que ele repassa é do Mercado
// Livre, não do token: sairia igual a token inválido, então vira 502.
const reusar = (controller: RequestHandler): RequestHandler => (req, res, next) => {
    const json = res.json.bind(res);
    res.json = (corpo) => {
        if (res.statusCode < 400) return json(corpo);
        if (res.statusCode === 401) res.status(502);
        return json(corpoDeErro(res.statusCode, corpo?.error, corpo?.details));
    };
    return controller(req, res, next);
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

// Campo do corpo que pertence a outra área: sem escrita nela, o pedido inteiro é recusado.
const exigirEscritaNoCampo = (res: Response, presente: boolean, campo: string, dominio: DominioIntegracao) => {
    if (presente && !tokenPermite(obterTokenIntegracao(res), dominio, "escrita")) {
        throw { status: 403, message: `Este token não tem acesso de escrita em ${dominio}, exigido para ${campo}.` } as ErroController;
    }
};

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

route.get("/produtos", exigirOperacao("listarProdutos"), responder(async (req, res) => {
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

route.get("/produtos/:id", exigirOperacao("buscarProduto"), responder(async (req, res) => {
    const [produto] = (await db.query(`${selectProdutos(res)} where p.id_produto = ?`, [idDaRota(req)])) as object[];
    if (!produto) throw { status: 404, message: "Produto não encontrado" } as ErroController;
    return { ...produto, atributos: await buscarAtributosProdutoML(idDaRota(req)) };
}));

route.get("/categorias", exigirOperacao("listarCategorias"), responder(async (req) =>
    paginar((await db.query(
        `select id_categoria, nome_categoria, codigo_categoria_ml from categoria order by nome_categoria`,
    )) as unknown[], req),
));

route.get("/familias", exigirOperacao("listarFamilias"), responder(async (req) =>
    paginar((await db.query(
        `select f.id_familia, f.nome_familia, count(p.id_produto) as total_produtos
         from familia f left join produto p on p.id_familia = f.id_familia
         group by f.id_familia order by f.nome_familia`,
    )) as unknown[], req),
));

// ======================= ANÚNCIOS =======================

const STATUS_ANUNCIO = ["rascunho", "ativo", "pausado", "em_analise", "encerrado"];

route.get("/anuncios", exigirOperacao("listarAnuncios"), responder(async (req) => {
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

route.get("/anuncios/desempenho", exigirOperacao("desempenhoAnuncios"), responder(async (req) => {
    const { periodo, anuncios } = await desempenhoAnuncios(diasDaJanela(req));
    return { periodo, ...paginar(anuncios, req) };
}));

route.get("/anuncios/:id", exigirOperacao("buscarAnuncio"), responder(async (req, res) => {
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

route.get("/vendas", exigirOperacao("listarVendas"), responder(async (req, res) => {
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

route.get("/vendas/:id", exigirOperacao("buscarVenda"), responder(async (req, res) =>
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

route.get("/financeiro/resumo", exigirOperacao("resumoFinanceiro"), responder((req) => resumoFinanceiro(filtrosFinanceiro(req))));

const AGRUPAMENTOS: AgrupamentoLucro[] = ["produto", "familia", "anuncio", "categoria", "dia", "semana", "mes"];

route.get("/financeiro/lucro", exigirOperacao("lucroPorAgrupamento"), responder(async (req) => {
    const agruparPor = (texto(req.query.agrupar_por) ?? "produto") as AgrupamentoLucro;
    if (!AGRUPAMENTOS.includes(agruparPor)) {
        throw { status: 400, message: `agrupar_por deve ser um de: ${AGRUPAMENTOS.join(", ")}` } as ErroController;
    }
    return paginar(await lucroPorAgrupamento(filtrosFinanceiro(req), agruparPor), req);
}));

route.get("/financeiro/custos", exigirOperacao("itensSemCusto"), responder(async (req) =>
    paginar(await custosAusentesFinanceiro(filtrosFinanceiro(req)), req),
));

route.get("/financeiro/lancamentos", exigirOperacao("lancamentosFinanceiro"), responder(async (req) =>
    paginar(await lancamentosFinanceiro(filtrosFinanceiro(req)), req),
));

// Onde se vende: só UF e cidade de entrega, que é o que o pedido guarda; nada de endereço ou CEP.
route.get("/financeiro/regioes", exigirOperacao("vendasPorRegiao"), responder(async (req) => {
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

route.get("/compras", exigirOperacao("listarCompras"), responder(async (req, res) => {
    const compras = await listarCompras({
        data_de: texto(req.query.data_de),
        data_ate: texto(req.query.data_ate),
        id_produto: inteiro(req.query.id_produto),
    });
    const pagina = paginar(compras, req);
    return { ...pagina, dados: pagina.dados.map((c) => compraParaIntegracao(c, res)) };
}));

route.get("/compras/:id", exigirOperacao("buscarCompra"), responder(async (req, res) =>
    compraParaIntegracao(await buscarCompraDetalhe(idDaRota(req)), res),
));

// ======================= ANÁLISES =======================

route.get("/anuncios/:id/visitas", exigirOperacao("visitasDiariasAnuncio"), responder(async (req) =>
    visitasDiariasAnuncio(idDaRota(req), diasDaJanela(req)),
));

route.get("/anuncios/:id/simulacao", exigirOperacao("simularPreco"), responder(async (req) => {
    const preco = Number(req.query.preco);
    if (!Number.isFinite(preco) || preco <= 0) throw { status: 400, message: "preco deve ser um número maior que zero" } as ErroController;
    return simularPrecoAnuncio(idDaRota(req), preco);
}));

route.get("/estoque/cobertura", exigirOperacao("coberturaEstoque"), responder(async (req, res) => {
    const situacao = texto(req.query.situacao);
    if (situacao && !(SITUACOES_COBERTURA as readonly string[]).includes(situacao)) {
        throw { status: 400, message: `situacao deve ser uma de: ${SITUACOES_COBERTURA.join(", ")}` } as ErroController;
    }
    const produtos = await coberturaEstoque(diasDaJanela(req), pode(res, "custos"));
    return paginar(situacao ? produtos.filter((p) => p.situacao === situacao) : produtos, req);
}));

// ======================= ESCRITA =======================

// Corpo ausente (DELETE, ações sem parâmetro) vira objeto vazio: os controllers desestruturam req.body.
route.use((req, _res, next) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) req.body = {};
    next();
});

const buscarProdutoPor = async (res: Response, coluna: "id_produto" | "sku_produto", valor: number | string) => {
    const [produto] = (await db.query(`${selectProdutos(res)} where p.${coluna} = ?`, [valor])) as { id_produto: number }[];
    if (!produto) throw { status: 404, message: "Produto não encontrado" } as ErroController;
    return produto;
};

const validarCamposProduto = (res: Response, p: Partial<ProductModel>) => {
    exigirEscritaNoCampo(res, p.quantidade_produto !== undefined, "quantidade_produto", "estoque");
    exigirEscritaNoCampo(res, p.custo_produto !== undefined, "custo_produto", "custos");
    const recusar = (message: string) => {
        throw { status: 400, message } as ErroController;
    };
    for (const campo of ["nome_produto", "sku_produto"] as const) {
        if (p[campo] !== undefined && !texto(p[campo])) recusar(`${campo} não pode ficar vazio`);
    }
    const numeroValido = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
    if (p.quantidade_produto !== undefined && !(numeroValido(p.quantidade_produto) && Number.isInteger(p.quantidade_produto))) {
        recusar("quantidade_produto deve ser um inteiro a partir de 0");
    }
    if (p.custo_produto !== undefined && !numeroValido(p.custo_produto)) recusar("custo_produto deve ser um número a partir de 0");
    for (const campo of CAMPOS_EMBALAGEM) {
        if (p[campo] != null && !(numeroValido(p[campo]) && Number(p[campo]) > 0)) recusar(`${campo} deve ser maior que zero`);
    }
    if (p.id_categoria !== undefined && !inteiro(p.id_categoria)) recusar("id_categoria inválido");
    if (p.id_familia != null && !inteiro(p.id_familia)) recusar("id_familia inválido");
    if (p.atributos !== undefined && !(Array.isArray(p.atributos) && p.atributos.every((a) => inteiro(a?.id_atributo) && typeof a.valor === "string"))) {
        recusar("atributos deve ser uma lista de { id_atributo, valor }");
    }
};

const exigirExistente = async (tabela: "categoria" | "familia", id: unknown) => {
    if (id == null) return;
    const [linha] = (await db.query(`select 1 from ${tabela} where id_${tabela} = ?`, [id])) as unknown[];
    if (!linha) throw { status: 400, message: `${tabela === "categoria" ? "Categoria" : "Família"} não encontrada` } as ErroController;
};

route.post("/produtos", exigirOperacao("cadastrarProduto"), responder(async (req, res) => {
    const p = req.body as ProductModel;
    validarCamposProduto(res, p);
    const sku = texto(p.sku_produto);
    if (!sku) throw { status: 400, message: "Informe sku_produto" } as ErroController;
    await exigirExistente("categoria", p.id_categoria);
    await exigirExistente("familia", p.id_familia);
    // A tela soma a quantidade ao SKU repetido; aqui isso mudaria o estoque de um produto que quem
    // chamou não disse que queria alterar.
    const [repetido] = (await db.query("select id_produto from produto where sku_produto = ?", [sku])) as { id_produto: number }[];
    if (repetido) throw { status: 409, message: `SKU já cadastrado no produto ${repetido.id_produto}. Use editarProduto.` } as ErroController;
    const { status, message } = await serviceCadastrarProdutoManual([{ ...p, sku_produto: sku }]);
    if (status >= 400) throw { status, message } as ErroController;
    res.status(201);
    return buscarProdutoPor(res, "sku_produto", sku);
}));

// Campo a campo: regravar o produto inteiro desfaria uma baixa de estoque feita no meio do caminho.
route.patch("/produtos/:id", exigirOperacao("editarProduto"), responder(async (req, res) => {
    const id = idDaRota(req);
    const p = req.body as Partial<ProductModel>;
    validarCamposProduto(res, p);
    await buscarProdutoPor(res, "id_produto", id);
    await exigirExistente("categoria", p.id_categoria);
    await exigirExistente("familia", p.id_familia);
    await validarValoresDeLista(db, p.atributos ?? []);

    const colunas = (["nome_produto", "sku_produto", "id_familia", "quantidade_produto"] as const).filter((c) => p[c] !== undefined);
    if (colunas.length > 0) {
        try {
            await db.query(`update produto set ${colunas.map((c) => `${c} = ?`).join(", ")} where id_produto = ?`, [...colunas.map((c) => p[c] ?? null), id]);
        } catch (erro) {
            if ((erro as { errno?: number }).errno === 1062) throw { status: 409, message: "Já existe outro produto com este SKU." } as ErroController;
            throw erro;
        }
    }
    await atualizarDadosParaAnuncio(id, {
        atributos: p.atributos,
        custo_produto: p.custo_produto,
        embalagem: Object.fromEntries(CAMPOS_EMBALAGEM.filter((c) => p[c] !== undefined).map((c) => [c, p[c]])),
        fiscal: { ncm_produto: p.ncm_produto, cest_produto: p.cest_produto, origem_produto: p.origem_produto },
        gtin_produto: p.gtin_produto,
        id_categoria: p.id_categoria,
    });
    return { ...(await buscarProdutoPor(res, "id_produto", id)), atributos: await buscarAtributosProdutoML(id) };
}));

route.delete("/produtos/:id", exigirOperacao("excluirProduto"), reusar(produtos.deletarProduto));

// "/ml" antes de "/:id", senão vira id.
route.get("/categorias/ml", exigirOperacao("buscarCategoriasML"), exigirMercadoLivreConectado, reusar(categorias.buscarCategoriasML));
route.get("/categorias/ml/atributos", exigirOperacao("atributosCategoriaML"), exigirMercadoLivreConectado, reusar(categorias.buscarAtributosCategoriaML));
route.get("/categorias/:id", exigirOperacao("buscarCategoria"), reusar(categorias.buscarCategoria));
route.post("/categorias", exigirOperacao("cadastrarCategoria"), reusar(categorias.cadastrarCategoria));
// O controller da tela responde sucesso para categoria inexistente; aqui um id errado do modelo precisa aparecer.
const categoriaDaRota: RequestHandler = responderAntes(async (req) => {
    const [linha] = (await db.query("select 1 from categoria where id_categoria = ?", [idDaRota(req)])) as unknown[];
    if (!linha) throw { status: 404, message: "Categoria não encontrada" } as ErroController;
});
route.patch("/categorias/:id", exigirOperacao("editarCategoria"), categoriaDaRota, reusar(categorias.editarCategoria));
route.post("/categorias/:id/importar-atributos", exigirOperacao("importarAtributosCategoria"), exigirMercadoLivreConectado, reusar(categorias.importarAtributosMercadoLivre));
route.delete("/categorias/:id", exigirOperacao("excluirCategoria"), responderAntes(async (req) => {
    const destino = inteiro(req.query.id_categoria_destino);
    if (destino === idDaRota(req)) throw { status: 400, message: "A categoria de destino deve ser outra" } as ErroController;
    await exigirExistente("categoria", destino);
    req.body = { id_categoria_destino: destino };
}), reusar(categorias.deletarCategoria));

route.get("/familias/:id", exigirOperacao("buscarFamilia"), responder(async (req, res) => {
    const [familia] = (await db.query("select id_familia, nome_familia from familia where id_familia = ?", [idDaRota(req)])) as object[];
    if (!familia) throw { status: 404, message: "Família não encontrada" } as ErroController;
    return { ...familia, produtos: await db.query(`${selectProdutos(res)} where p.id_familia = ? order by p.nome_produto`, [idDaRota(req)]) };
}));
route.post("/familias", exigirOperacao("cadastrarFamilia"), reusar(familias.cadastrarFamilia));
route.patch("/familias/:id", exigirOperacao("editarFamilia"), reusar(familias.editarFamilia));
route.post("/familias/:id/produtos", exigirOperacao("vincularProdutoFamilia"), responderAntes(async (req) => exigirExistente("familia", idDaRota(req))), reusar(familias.vincularProduto));
route.delete("/familias/produtos/:idProduto", exigirOperacao("desvincularProdutoFamilia"), reusar(familias.desvincularProduto));
route.delete("/familias/:id", exigirOperacao("excluirFamilia"), reusar(familias.deletarFamilia));

const ml = exigirMercadoLivreConectado;
route.get("/anuncios/:id/dados-fiscais", exigirOperacao("dadosFiscaisAnuncio"), reusar(anuncios.consultarDadosFiscais));
route.get("/anuncios/:id/variacoes-disponiveis", exigirOperacao("variacoesDisponiveisAnuncio"), reusar(anuncios.listarVariacoesDisponiveis));
route.post("/anuncios/validar", exigirOperacao("validarAnuncio"), ml, reusar(anuncios.validar));
route.post("/anuncios", exigirOperacao("criarAnuncio"), ml, reusar(anuncios.criar));
route.patch("/anuncios/:id", exigirOperacao("editarAnuncio"), ml, responderAntes(async (req, res) => {
    const itens = req.body.itens;
    if (itens !== undefined && !Array.isArray(itens)) throw { status: 400, message: "itens deve ser uma lista" } as ErroController;
    exigirEscritaNoCampo(res, !!itens?.some((i: { atributos_variacao?: unknown } | null) => i?.atributos_variacao !== undefined), "atributos_variacao", "produtos");
}), reusar(anuncios.editar));
route.patch("/anuncios/:id/status", exigirOperacao("alterarStatusAnuncio"), ml, reusar(anuncios.alterarStatus));
route.post("/anuncios/:id/variacoes", exigirOperacao("adicionarVariacoesAnuncio"), ml, reusar(anuncios.adicionarVariacoes));
route.put("/anuncios/:id/dados-fiscais", exigirOperacao("salvarDadosFiscaisAnuncio"), ml, reusar(anuncios.salvarDadosFiscais));
route.patch("/anuncios/:id/vinculo", exigirOperacao("vincularAnuncio"), ml, reusar(anuncios.vincular));
route.post("/anuncios/:id/sincronizar", exigirOperacao("sincronizarAnuncio"), ml, reusar(anuncios.sincronizarUm));
route.delete("/anuncios/:id", exigirOperacao("excluirAnuncio"), ml, reusar(anuncios.excluir));

route.get("/tabelas-medidas", exigirOperacao("listarTabelasMedidas"), ml, reusar(anuncios.listarTabelasMedidas));
route.get("/tabelas-medidas/situacao", exigirOperacao("situacaoTabelaMedidas"), ml, reusar(anuncios.listarGradesAnuncio));
route.get("/tabelas-medidas/:id/modelo-linha", exigirOperacao("modeloLinhaTabelaMedidas"), ml, reusar(anuncios.modeloLinhaTabelaMedidas));
route.post("/tabelas-medidas", exigirOperacao("criarTabelaMedidas"), ml, reusar(anuncios.criarTabelaMedidas));
route.post("/tabelas-medidas/:id/linhas", exigirOperacao("acrescentarLinhaTabelaMedidas"), ml, reusar(anuncios.acrescentarLinhaTabelaMedidas));
route.delete("/tabelas-medidas/:id", exigirOperacao("excluirTabelaMedidas"), ml, reusar(anuncios.excluirTabelaMedidas));

// O comprador não entra nem sai por aqui: a venda nova fica sem nome e a edição preserva o que já tinha.
const vendaDoCorpo = (corpo: DadosVendaManual): DadosVendaManual => ({
    data_venda: corpo.data_venda,
    canal_venda: corpo.canal_venda,
    cidade_venda: corpo.cidade_venda,
    estado_venda: corpo.estado_venda,
    itens: corpo.itens,
});

const devolverVenda = (venda: VendaDetalhe, res: Response) => {
    void verificarAlertas();
    return paraIntegracao(venda, res);
};

route.get("/vendas/:id/documentos", exigirOperacao("documentosVenda"), ml, responder((req) => consultarDocumentosVenda(idDaRota(req))));
route.post("/vendas/sincronizar", exigirOperacao("sincronizarVendas"), ml, reusar(vendas.sincronizar));
route.post("/vendas", exigirOperacao("registrarVendaManual"), responder(async (req, res) => {
    const venda = await registrarVendaManual(vendaDoCorpo(req.body));
    res.status(201);
    return devolverVenda(venda, res);
}));
route.put("/vendas/:id", exigirOperacao("editarVendaManual"), responder(async (req, res) => {
    const atual = await buscarVendaDetalhe(idDaRota(req));
    const nova = vendaDoCorpo(req.body);
    return devolverVenda(await editarVendaManual(idDaRota(req), {
        ...nova,
        nome_comprador_venda: atual.nome_comprador_venda,
        canal_venda: nova.canal_venda ?? atual.canal_venda,
        cidade_venda: nova.cidade_venda ?? atual.cidade_venda,
        estado_venda: nova.estado_venda ?? atual.estado_venda,
    }), res);
}));
route.patch("/vendas/:id/cancelar", exigirOperacao("cancelarVendaManual"), responder(async (req, res) => devolverVenda(await cancelarVendaManual(idDaRota(req)), res)));
route.delete("/vendas/:id", exigirOperacao("excluirVendaManual"), reusar(vendas.excluirManual));

export default route;

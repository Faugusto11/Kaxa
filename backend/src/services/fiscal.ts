import { db } from "../utils/banco.js";
import {
    buscarInformacaoFiscalItemML,
    buscarInformacaoFiscalSkuML,
    InformacaoFiscalML,
    obterTokenAcessoMercadoLivre,
    salvarInformacaoFiscalSkuML,
    vincularSkuFiscalItemML,
} from "../utils/mercadoLivre.js";
import { comCacheML, MINUTO } from "../utils/cacheML.js";
import { ErroController } from "../models/utils.js";
import { origemProduto } from "./produtos.js";

// Dados fiscais do produto no Mercado Livre (#61). Na primeira venda de um SKU, o Faturador só
// emite a NF-e se o SKU tiver NCM, origem e CSOSN cadastrados no ML; com eles lá, nota e etiqueta
// saem sozinhas. O sistema exige NCM e origem para anunciar e manda os dados ao ML.

// Os itens da conta usam estes dois valores (verificado em 02/10/2026): a loja é do Simples
// (sem regra tributária; o que conta é o CSOSN) e revende o que compra. Não viram campo do produto
// porque não variam de um produto para outro nesta loja.
const ORIGIN_TYPE = "reseller";
const CSOSN = "102";

type ProdutoFiscal = {
    id_produto: number;
    nome_produto: string;
    sku_produto: string;
    gtin_produto: string | null;
    ncm_produto: string | null;
    cest_produto: string | null;
    origem_produto: number | null;
    custo_produto: number | null;
    peso_embalagem_produto: number | null;
};

const SELECT_PRODUTO_FISCAL = `select id_produto, nome_produto, sku_produto, gtin_produto, ncm_produto, cest_produto,
    origem_produto, custo_produto, peso_embalagem_produto from produto`;

export const pendenciasFiscais = (p: Pick<ProdutoFiscal, "ncm_produto" | "origem_produto">): string[] => {
    const faltando: string[] = [];
    // 8 dígitos, não só "preenchido": o autosave da tela grava o NCM enquanto é digitado.
    if ((p.ncm_produto ?? "").replace(/\D/g, "").length !== 8) faltando.push("NCM");
    if (p.origem_produto === null || p.origem_produto === undefined) faltando.push("origem");
    return faltando;
};

// Barra a publicação de anúncio com produto sem NCM ou origem: sem eles o Faturador não emite a
// nota da primeira venda, e o problema só apareceria depois de vendido.
export const exigirDadosFiscais = async (idsProdutos: number[]) => {
    if (idsProdutos.length === 0) return;
    const produtos = (await db.query(`${SELECT_PRODUTO_FISCAL} where id_produto in (?)`, [idsProdutos])) as ProdutoFiscal[];
    const incompletos = produtos
        .map((p) => ({ nome: p.nome_produto, faltando: pendenciasFiscais(p) }))
        .filter((p) => p.faltando.length > 0);
    if (incompletos.length > 0) {
        throw {
            status: 400,
            message: `Preencha os dados fiscais antes de anunciar: ${incompletos.map((p) => `${p.nome} (${p.faltando.join(" e ")})`).join("; ")}`,
            details: { codigo: "DADOS_FISCAIS_INCOMPLETOS" },
        } as ErroController;
    }
};

const somenteDigitos = (valor: string | null) => (valor ?? "").replace(/\D/g, "");

const montarInformacaoFiscal = (p: ProdutoFiscal): InformacaoFiscalML => {
    const cest = somenteDigitos(p.cest_produto);
    const ean = somenteDigitos(p.gtin_produto);
    const custo = Number(p.custo_produto ?? 0);
    const peso = Number(p.peso_embalagem_produto ?? 0);
    return {
        sku: p.sku_produto,
        title: p.nome_produto.slice(0, 120),
        type: "single",
        measurement_unit: "UNID",
        ...(custo > 0 ? { cost: custo } : {}),
        tax_information: {
            ncm: somenteDigitos(p.ncm_produto),
            origin_type: ORIGIN_TYPE,
            origin_detail: String(p.origem_produto),
            csosn: CSOSN,
            ...(cest ? { cest } : {}),
            ...(ean ? { ean } : {}),
            // O ML guarda em kg; o produto, em gramas (peso do pacote, que é o bruto).
            ...(peso > 0 ? { gross_weight: Number((peso / 1000).toFixed(3)) } : {}),
        },
    };
};

// codigo_anuncio_item guarda o MLB em três formatos (ver codigosPossiveisDoItem em services/vendas.ts).
const itemDoCodigo = (codigo: string): { idItem: string; idVariacao: string | null } | null => {
    const variacao = /^(MLB\d+)-VAR-(\d+)$/.exec(codigo);
    if (variacao) return { idItem: variacao[1], idVariacao: variacao[2] };
    const item = /^(MLB\d+)(?:-UNICO)?$/.exec(codigo);
    return item ? { idItem: item[1], idVariacao: null } : null;
};

type ItemFiscalDoAnuncio = { produto: ProdutoFiscal; codigo_anuncio_item: string };

const itensFiscaisDoAnuncio = async (idAnuncio: number): Promise<ItemFiscalDoAnuncio[]> => {
    const linhas = (await db.query(
        `select ai.codigo_anuncio_item, p.id_produto, p.nome_produto, p.sku_produto, p.gtin_produto, p.ncm_produto,
                p.cest_produto, p.origem_produto, p.custo_produto, p.peso_embalagem_produto
         from anuncio_item ai
         join produto p on p.id_produto = ai.id_produto
         where ai.id_anuncio = ?
         order by ai.id_anuncio_item`,
        [idAnuncio],
    )) as (ProdutoFiscal & { codigo_anuncio_item: string })[];
    return linhas.map(({ codigo_anuncio_item, ...produto }) => ({ produto, codigo_anuncio_item }));
};

// Manda ao ML os dados fiscais dos produtos de um anúncio e liga cada SKU ao seu item/variação.
//
// "atualizar": false (publicação/edição do anúncio) só cria os dados de SKU que ainda não existem
// no ML — dado que já está lá não é sobrescrito sem o usuário ver a diferença. true (formulário
// fiscal da tela de anúncios, onde a diferença é mostrada) atualiza.
//
// Nunca lança: falha aqui não desfaz anúncio publicado. Devolve avisos para a tela.
export const enviarDadosFiscaisDoAnuncio = async (idAnuncio: number, atualizar = false): Promise<string[]> => {
    const avisos: string[] = [];
    let accessToken: string;
    try {
        accessToken = await obterTokenAcessoMercadoLivre();
    } catch {
        return ["Dados fiscais não enviados ao Mercado Livre: conta desconectada."];
    }

    for (const { produto, codigo_anuncio_item } of await itensFiscaisDoAnuncio(idAnuncio)) {
        const alvo = itemDoCodigo(codigo_anuncio_item);
        if (!alvo) continue;
        if (pendenciasFiscais(produto).length > 0) {
            avisos.push(`${produto.nome_produto}: dados fiscais incompletos, não enviados ao Mercado Livre.`);
            continue;
        }
        try {
            const existente = await buscarInformacaoFiscalSkuML(accessToken, produto.sku_produto);
            if (!existente || atualizar) {
                await salvarInformacaoFiscalSkuML(accessToken, montarInformacaoFiscal(produto), !!existente);
            }
            const vinculo = await buscarInformacaoFiscalItemML(accessToken, alvo.idItem);
            if (vinculo?.sku?.sku !== produto.sku_produto || alvo.idVariacao) {
                await vincularSkuFiscalItemML(accessToken, produto.sku_produto, alvo.idItem, alvo.idVariacao);
            }
        } catch (erro) {
            const mensagem = (erro as ErroController)?.message ?? "erro desconhecido";
            avisos.push(`${produto.nome_produto}: o Mercado Livre recusou os dados fiscais (${mensagem}).`);
        }
    }
    return avisos;
};

export type DadosFiscaisItemAnuncio = {
    id_produto: number;
    nome_produto: string;
    sku_produto: string;
    codigo_anuncio_item: string;
    sistema: { ncm_produto: string | null; cest_produto: string | null; origem_produto: number | null };
    // O que está cadastrado no ML para o SKU ligado ao item; null = nada cadastrado.
    mercado_livre: {
        sku: string;
        ncm: string | null;
        cest: string | null;
        origem: string | null;
        csosn: string | null;
    } | null;
    pendencias: string[];
};

// Para o formulário fiscal da tela de anúncios: o que o sistema tem e o que o ML tem, lado a lado.
export const consultarDadosFiscaisAnuncio = async (
    idAnuncio: number,
): Promise<{ itens: DadosFiscaisItemAnuncio[]; erro_mercado_livre: string | null }> => {
    const itens = await itensFiscaisDoAnuncio(idAnuncio);
    let accessToken: string | null = null;
    let erroML: string | null = null;
    try {
        accessToken = await obterTokenAcessoMercadoLivre();
    } catch {
        erroML = "Conta do Mercado Livre desconectada: só os dados do sistema estão visíveis.";
    }

    const resultado: DadosFiscaisItemAnuncio[] = [];
    for (const { produto, codigo_anuncio_item } of itens) {
        let ml: DadosFiscaisItemAnuncio["mercado_livre"] = null;
        const alvo = itemDoCodigo(codigo_anuncio_item);
        if (accessToken && alvo) {
            try {
                const token = accessToken;
                const sku = await comCacheML(token, `fiscal:${alvo.idItem}|${produto.sku_produto}`, 5 * MINUTO, async () => {
                    const vinculo = await buscarInformacaoFiscalItemML(token, alvo.idItem);
                    return vinculo?.sku ?? (await buscarInformacaoFiscalSkuML(token, produto.sku_produto));
                });
                if (sku) {
                    ml = {
                        sku: sku.sku,
                        ncm: sku.tax_information?.ncm ?? null,
                        cest: sku.tax_information?.cest ?? null,
                        origem: sku.tax_information?.origin_detail ?? null,
                        csosn: sku.tax_information?.csosn ?? null,
                    };
                }
            } catch (erro) {
                erroML = `Não foi possível consultar o Mercado Livre (${(erro as ErroController)?.message ?? "erro"}).`;
            }
        }
        resultado.push({
            id_produto: produto.id_produto,
            nome_produto: produto.nome_produto,
            sku_produto: produto.sku_produto,
            codigo_anuncio_item,
            sistema: { ncm_produto: produto.ncm_produto, cest_produto: produto.cest_produto, origem_produto: produto.origem_produto },
            mercado_livre: ml,
            pendencias: pendenciasFiscais(produto),
        });
    }
    return { itens: resultado, erro_mercado_livre: erroML };
};

export type EdicaoFiscalProduto = { id_produto: number; ncm_produto: string; cest_produto?: string | null; origem_produto: number };

export const validarEdicaoFiscal = (dados: EdicaoFiscalProduto) => {
    const ncm = somenteDigitos(dados.ncm_produto);
    const cest = somenteDigitos(dados.cest_produto ?? null);
    const origem = origemProduto(dados.origem_produto);
    if (ncm.length !== 8) throw { status: 400, message: "NCM deve ter 8 dígitos" } as ErroController;
    if (cest && cest.length !== 7) throw { status: 400, message: "CEST deve ter 7 dígitos" } as ErroController;
    if (origem === null) throw { status: 400, message: "Escolha a origem da mercadoria" } as ErroController;
    return { ncm, cest: cest || null, origem };
};

// Formulário fiscal da tela de anúncios: grava no produto e manda ao ML na hora, atualizando o que
// estiver lá (a tela mostrou a diferença antes).
export const salvarDadosFiscaisAnuncio = async (idAnuncio: number, produtos: EdicaoFiscalProduto[]): Promise<string[]> => {
    if (!Array.isArray(produtos) || produtos.length === 0) {
        throw { status: 400, message: "Nenhum produto informado" } as ErroController;
    }
    const doAnuncio = new Set((await itensFiscaisDoAnuncio(idAnuncio)).map((i) => i.produto.id_produto));
    const validados = produtos.map((p) => {
        if (!doAnuncio.has(Number(p.id_produto))) {
            throw { status: 400, message: `Produto ${p.id_produto} não pertence a este anúncio` } as ErroController;
        }
        return { id: Number(p.id_produto), ...validarEdicaoFiscal(p) };
    });

    for (const p of validados) {
        await db.query("update produto set ncm_produto = ?, cest_produto = ?, origem_produto = ? where id_produto = ?", [p.ncm, p.cest, p.origem, p.id]);
    }
    return enviarDadosFiscaisDoAnuncio(idAnuncio, true);
};

import { DominioIntegracao, NivelAcessoIntegracao } from "../models/tokensIntegracao.js";

type Exigencia = [DominioIntegracao, Exclude<NivelAcessoIntegracao, "nenhum">];

const ler = (...dominios: DominioIntegracao[]): Exigencia[] => dominios.map((d) => [d, "leitura"]);
const escrever = (...dominios: DominioIntegracao[]): Exigencia[] => dominios.map((d) => [d, "escrita"]);

// O que cada operação da API de integração exige do token. Fonte única: a rota bloqueia por aqui
// (exigirOperacao) e o openapi.json de cada token só lista o que passa por aqui, então o cliente de
// IA não chega a conhecer a ferramenta que o token não alcança.
// Operação que mexe em dado de outra área (venda manual baixa estoque, excluir categoria migra
// produtos) exige as duas.
export const ESCOPOS_OPERACOES = {
    descreverToken: [],

    listarProdutos: ler("produtos"),
    buscarProduto: ler("produtos"),
    cadastrarProduto: escrever("produtos"),
    editarProduto: escrever("produtos"),
    excluirProduto: escrever("produtos", "estoque"),

    listarCategorias: ler("categorias"),
    buscarCategoria: ler("categorias"),
    buscarCategoriasML: ler("categorias"),
    atributosCategoriaML: ler("categorias"),
    cadastrarCategoria: escrever("categorias"),
    editarCategoria: escrever("categorias", "produtos"),
    importarAtributosCategoria: escrever("categorias", "produtos"),
    excluirCategoria: escrever("categorias", "produtos"),

    listarFamilias: ler("familias"),
    buscarFamilia: ler("familias", "produtos"),
    cadastrarFamilia: escrever("familias"),
    editarFamilia: escrever("familias"),
    vincularProdutoFamilia: escrever("familias"),
    desvincularProdutoFamilia: escrever("familias"),
    excluirFamilia: escrever("familias"),

    listarAnuncios: ler("anuncios"),
    buscarAnuncio: ler("anuncios"),
    dadosFiscaisAnuncio: ler("anuncios", "produtos"),
    variacoesDisponiveisAnuncio: ler("anuncios", "produtos", "estoque"),
    validarAnuncio: escrever("anuncios"),
    criarAnuncio: escrever("anuncios"),
    editarAnuncio: escrever("anuncios"),
    alterarStatusAnuncio: escrever("anuncios"),
    adicionarVariacoesAnuncio: escrever("anuncios"),
    salvarDadosFiscaisAnuncio: escrever("anuncios", "produtos"),
    vincularAnuncio: escrever("anuncios"),
    sincronizarAnuncio: escrever("anuncios"),
    excluirAnuncio: escrever("anuncios"),

    situacaoTabelaMedidas: ler("tabelas_medidas"),
    listarTabelasMedidas: ler("tabelas_medidas"),
    modeloLinhaTabelaMedidas: ler("tabelas_medidas"),
    criarTabelaMedidas: escrever("tabelas_medidas"),
    acrescentarLinhaTabelaMedidas: escrever("tabelas_medidas"),
    excluirTabelaMedidas: escrever("tabelas_medidas"),

    listarVendas: ler("vendas"),
    buscarVenda: ler("vendas"),
    documentosVenda: ler("documentos_venda"),
    registrarVendaManual: escrever("vendas", "estoque"),
    editarVendaManual: escrever("vendas", "estoque"),
    cancelarVendaManual: escrever("vendas", "estoque"),
    excluirVendaManual: escrever("vendas", "estoque"),
    sincronizarVendas: escrever("vendas", "estoque"),

    // Custo e lucro são a área "custos": quem os devolve exige as duas.
    resumoFinanceiro: ler("financeiro", "custos"),
    lucroPorAgrupamento: ler("financeiro", "custos"),
    itensSemCusto: ler("financeiro"),
    lancamentosFinanceiro: ler("financeiro", "custos"),
    vendasPorRegiao: ler("financeiro"),
    listarCompras: ler("compras"),
    buscarCompra: ler("compras"),

    desempenhoAnuncios: ler("anuncios", "vendas"),
    visitasDiariasAnuncio: ler("anuncios", "vendas"),
    simularPreco: ler("anuncios", "custos"),
    coberturaEstoque: ler("produtos", "estoque"),
} satisfies Record<string, Exigencia[]>;

export type OperacaoIntegracao = keyof typeof ESCOPOS_OPERACOES;

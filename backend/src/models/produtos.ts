//Tipagem controller
export type TipoOrigemCadastroProduto = "MANUAL" | "NFE";

export interface ProductModel {
    id_produto: number,
    id_familia?: number | null
    id_categoria: number
    nome_produto: string,
    quantidade_produto: number,
    custo_produto: number,
    sku_produto: string,
    gtin_produto: string | undefined,
    ncm_produto: string | undefined,
    cest_produto: string | undefined,
    atributos?: { id_atributo: number; valor: string }[],
    // Resolução de conflito de GTIN já duplicado em outro produto (ver serviceCadastrarProdutoManual
    // e cadastrarPorNFe): "somar" reaproveita id_produto_gtin_duplicado e incrementa o estoque dele
    // em vez de criar um produto novo; "novo" ignora o produto existente e cadastra normalmente.
    acao_gtin_duplicado?: "somar" | "novo",
    id_produto_gtin_duplicado?: number,
}

// Produto já cadastrado com o mesmo GTIN de um item que está sendo cadastrado agora — devolvido
// ao front para que o usuário escolha entre somar ao estoque existente ou criar um produto novo.
export interface ConflitoGtinModel {
    index: number,
    gtin: string,
    produto_existente: {
        id_produto: number,
        nome_produto: string,
        sku_produto: string,
        quantidade_produto: number,
    },
}

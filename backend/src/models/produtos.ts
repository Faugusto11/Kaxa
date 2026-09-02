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
    // Resolução de conflito de SKU ou GTIN já duplicado em outro produto (ver
    // serviceCadastrarProdutoManual e cadastrarPorNFe): "somar" reaproveita id_produto_duplicado e
    // incrementa o estoque dele em vez de criar um produto novo; "novo" ignora o produto existente e
    // cadastra normalmente — só é uma opção válida para conflito de GTIN, já que SKU é único no banco
    // (uk_produto_sku) e cadastrar "novo" mantendo o mesmo SKU sempre falharia na constraint.
    acao_duplicidade?: "somar" | "novo",
    id_produto_duplicado?: number,
}

// Produto já cadastrado com o mesmo SKU ou GTIN de um item que está sendo cadastrado agora —
// devolvido ao front para que o usuário escolha entre somar ao estoque existente ou criar um produto
// novo (esta última opção só faz sentido para tipo "gtin": SKU é a identidade única do produto no
// banco — uk_produto_sku — então um conflito de SKU só pode ser resolvido somando ao existente ou
// voltando e digitando outro SKU).
export interface ConflitoDuplicidadeModel {
    index: number,
    tipo: "sku" | "gtin",
    valor: string,
    produto_existente: {
        id_produto: number,
        nome_produto: string,
        sku_produto: string,
        quantidade_produto: number,
    },
}

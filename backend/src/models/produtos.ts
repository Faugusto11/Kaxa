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
}

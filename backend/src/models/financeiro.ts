export type FiltroFinanceiro = {
    data_de?: string;
    data_ate?: string;
    id_anuncio?: number;
    id_familia?: number;
    id_produto?: number;
};

export type ResumoFinanceiro = {
    faturamento: number;
    custo: number;
    lucro: number;
    total_vendas: number;
    // Itens vendidos cujo produto não tinha custo_produto cadastrado — o lucro calculado ignora
    // esses itens (custo tratado como 0), então precisa ficar visível que o número está subestimado
    // em vez de passar uma falsa sensação de precisão (ver #25: "divergência deve ser sinalizada").
    itens_com_custo_ausente: number;
};

export type AgrupamentoLucro = "produto" | "familia" | "anuncio" | "dia" | "semana" | "mes";

export type LinhaRankingLucro = {
    chave: string;
    rotulo: string;
    faturamento: number;
    custo: number;
    lucro: number;
    itens_com_custo_ausente: number;
};

// Um item de venda sem custo_produto cadastrado no momento da venda — usado para sinalizar dados
// incompletos em vez de escondê-los atrás de um lucro calculado como se o custo fosse zero.
export type ItemCustoAusente = {
    id_venda: number;
    cod_venda: string;
    data_venda: Date | string;
    codigo_anuncio_item: string;
    nome_produto: string | null;
    quantidade_venda_item: number;
    valor_venda_item: number;
};

// Aba "Compras" do financeiro: gasto da empresa registrado em entrada_estoque (NF-e ou cadastro
// manual de produto), não em venda — é o outro lado do fluxo de caixa.
export type CompraItemDetalhe = {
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

export type CompraDetalhe = {
    id_entrada_estoque: number;
    origem_entrada_estoque: "NFE" | "MANUAL";
    chave_nfe_entrada_estoque: string | null;
    fornecedor_entrada_estoque: string;
    data_entrada_estoque: Date | string;
    observacao_entrada_estoque: string;
    valor_total_entrada: number;
    itens: CompraItemDetalhe[];
};

export type FiltroCompras = {
    data_de?: string;
    data_ate?: string;
    id_produto?: number;
    // Busca livre por fornecedor, chave de NF-e, nome do produto ou SKU interno.
    busca?: string;
};

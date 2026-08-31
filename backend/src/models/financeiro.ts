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

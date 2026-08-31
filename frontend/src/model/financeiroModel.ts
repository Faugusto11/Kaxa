export type AgrupamentoLucroModel = "produto" | "familia" | "anuncio" | "dia" | "semana" | "mes";

export interface ResumoFinanceiroModel {
  faturamento: number;
  custo: number;
  lucro: number;
  total_vendas: number;
  itens_com_custo_ausente: number;
}

export interface LinhaRankingLucroModel {
  chave: string;
  rotulo: string;
  faturamento: number;
  custo: number;
  lucro: number;
  itens_com_custo_ausente: number;
}

export interface ItemCustoAusenteModel {
  id_venda: number;
  cod_venda: string;
  data_venda: string;
  codigo_anuncio_item: string;
  nome_produto: string | null;
  quantidade_venda_item: number;
  valor_venda_item: number;
}

export interface FiltroFinanceiroModel {
  data_de?: string;
  data_ate?: string;
  id_anuncio?: number;
  id_familia?: number;
  id_produto?: number;
}

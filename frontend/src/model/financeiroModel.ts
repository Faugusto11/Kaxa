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

export interface CompraItemDetalheModel {
  id_entrada_estoque_item: number;
  id_produto: number;
  nome_produto: string | null;
  sku_produto: string | null;
  gtin_produto: string | null;
  ncm_produto: string | null;
  cest_produto: string | null;
  quantidade_entrada_estoque_item: number;
  custo_unitario_entrada_item: number;
}

export interface CompraDetalheModel {
  id_entrada_estoque: number;
  origem_entrada_estoque: "NFE" | "MANUAL";
  chave_nfe_entrada_estoque: string | null;
  fornecedor_entrada_estoque: string;
  data_entrada_estoque: string;
  observacao_entrada_estoque: string;
  valor_total_entrada: number;
  itens: CompraItemDetalheModel[];
}

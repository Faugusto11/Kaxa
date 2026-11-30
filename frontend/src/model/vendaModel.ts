export type StatusVenda = "pago" | "cancelado";
export type OrigemVenda = "mercado_livre" | "manual";

export interface VendaItemDetalheModel {
  id_venda_item: number;
  // Campos de anúncio são nulos em item de venda manual (#50).
  id_anuncio_item: number | null;
  codigo_anuncio_item: string | null;
  id_anuncio: number | null;
  codigo_anuncio: string | null;
  titulo_anuncio: string | null;
  id_produto: number | null;
  nome_produto: string | null;
  sku_produto: string | null;
  quantidade_venda_item: number;
  valor_venda_item: number;
  custo_venda_item: number | null;
}

export interface VendaDetalheModel {
  id_venda: number;
  cod_venda: string;
  estado_venda: string | null;
  cidade_venda: string | null;
  data_venda: string;
  valor_total_venda: number;
  status_venda: StatusVenda;
  baixa_estoque_aplicada_venda: boolean;
  nome_comprador_venda: string | null;
  apelido_comprador_venda: string | null;
  origem_venda: OrigemVenda;
  canal_venda: string | null;
  itens: VendaItemDetalheModel[];
}

// Nota fiscal do Faturador e etiqueta do Mercado Envios de uma venda do ML (#45). motivo explica
// por que o documento ainda não está disponível.
export interface DisponibilidadeDocumentoModel {
  disponivel: boolean;
  motivo: string | null;
}

export interface DocumentosVendaModel {
  nota_fiscal: DisponibilidadeDocumentoModel & { pode_emitir: boolean };
  etiqueta: DisponibilidadeDocumentoModel;
}

// Situação do envio no ML, lida na hora (GET /api/vendas/envios).
export type SituacaoEnvio = "hoje" | "proximos" | "transito" | "finalizada";

export interface EnvioVendaModel {
  id_venda: number;
  situacao: SituacaoEnvio;
  despachar_ate: string | null;
  liberado_em: string | null;
}

export interface EnviosModel {
  // Início da consulta: venda do ML anterior a isto é finalizada.
  desde: string;
  envios: EnvioVendaModel[];
}

export interface FiltroVendasModel {
  data_de?: string;
  data_ate?: string;
  status?: StatusVenda;
  id_anuncio?: number;
  id_produto?: number;
  origem?: OrigemVenda;
  busca?: string;
}

export interface ResultadoSincronizacaoVendasModel {
  pedidos_encontrados: number;
  vendas_inseridas: number;
  vendas_atualizadas: number;
  baixas_estoque_aplicadas: number;
  avisos: string[];
}

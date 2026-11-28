// Campanhas e promoções do Mercado Livre (#51) — espelha backend/src/models/promocoes.ts.

// Campanhas desligadas por enquanto: rota e atalhos ocultos por esta chave (o backend tem a mesma).
export const CAMPANHAS_ATIVAS = false;

export type StatusPromocao = "candidato" | "programado" | "ativo";

export interface PromocaoLocalModel {
  codigo_item_ml: string;
  id_anuncio: number;
  titulo_anuncio: string;
  tipo: string;
  codigo_campanha: string;
  nome: string | null;
  status: StatusPromocao;
  preco_original: number | null;
  preco_promocional: number | null;
  preco_minimo: number | null;
  preco_maximo: number | null;
  preco_sugerido: number | null;
  codigo_oferta: string | null;
  inicio: string | null;
  fim: string | null;
  custo: number | null;
}

export interface ItemCampanhaModel {
  codigo_item_ml: string;
  id_anuncio: number | null;
  titulo_anuncio: string | null;
  status: StatusPromocao;
  preco_original: number | null;
  preco_promocional: number | null;
  preco_minimo: number | null;
  preco_maximo: number | null;
  preco_sugerido: number | null;
  codigo_oferta: string | null;
  custo: number | null;
  // Oferta relâmpago: faixa de unidades a reservar (convite) ou quantas foram reservadas.
  estoque_minimo: number | null;
  estoque_maximo: number | null;
  estoque_reservado: number | null;
  quantidade_anunciada: number | null;
}

export interface CampanhaModel {
  codigo: string;
  tipo: string;
  nome: string | null;
  status: string;
  inicio: string | null;
  fim: string | null;
  prazo_adesao: string | null;
  itens: ItemCampanhaModel[];
}

export interface CampanhasEPromocoesModel {
  campanhas: CampanhaModel[];
  descontos: PromocaoLocalModel[];
}

export interface ItemAnuncioPromocaoModel {
  codigo_item_ml: string;
  nome: string | null;
  preco: number | null;
  custo: number | null;
  promocoes: PromocaoLocalModel[];
}

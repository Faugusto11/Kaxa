export type TokensMercadoLivre = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  user_id: number;
  refresh_token: string;
};

export type ConfiguracaoMercadoLivre = {
  id_token_mercado_livre: number;
  id_usuario_token_mercado_livre: number | null;
  access_key_token_mercado_livre: string | null;
  refresh_key_token_mercado_livre: string | null;
  tipo_token_mercado_livre: string | null;
  escopo_token_mercado_livre: string | null;
  data_expiracao_token_mercado_livre: Date | string | null;
  status_token_mercado_livre: "desconectado" | "conectado" | "erro";
};

export type ErroMercadoLivre = {
  status: number;
  message: string;
  details?: unknown;
};

export type DadosTokenMercadoLivre = {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
};

export type CategoriaMercadoLivre = {
  category_id: string;
  category_name: string;
  domain_id?: string;
  domain_name?: string;
};

export type NoArvoreCategoriaMercadoLivre = {
  id: string;
  name: string;
  children_categories?: { id: string; name: string }[];
};

export type AtributoCategoriaMercadoLivre = {
  id: string;
  name: string;
  value_type: string;
  tags?: {
    required?: boolean;
    allow_variations?: boolean;
    variation_attribute?: boolean;
    hidden?: boolean;
    read_only?: boolean;
  };
  values?: { id: string; name: string }[];
};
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
  path_from_root?: { id: string; name: string }[];
  // Anúncios ativos na categoria; só usado pelo desempate de relevância na busca por nome.
  total_items_in_this_category?: number;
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
    // Filtro da tabela de medidas: em categoria de moda, o POST /catalog/charts/search exige
    // exatamente os atributos marcados assim (em Calças, BRAND e GENDER) para achar as grades da
    // conta. Omitir um responde 400 required_filter_missing.
    grid_filter?: boolean;
    // Aparece nos atributos da categoria quando ela usa guia de tamanhos (em Calças, no GENDER).
    // Junto com a presença do atributo SIZE_GRID_ID é o que diz que a categoria exige grade.
    grid_template_required?: boolean;
    // Obrigatório "com alternativa": no GTIN, quer dizer que o anúncio leva o código ou o motivo
    // de não ter um (EMPTY_GTIN_REASON). Não vem junto de "required".
    conditional_required?: boolean;
  };
  values?: { id: string; name: string }[];
  // Só presentes quando value_type é "number_unit" (ex.: UNIT_VOLUME) — o valor tem que ir
  // acompanhado de uma dessas unidades, não é número livre.
  allowed_units?: { id: string; name: string }[];
  default_unit?: string;
};

// Pedido devolvido por GET /orders/search (results[]) e GET /orders/{id} — mesmo formato nos dois.
// receiver_address costuma vir só dentro de "shipping" e nem sempre completo (depende do modo de
// envio); por isso os campos de endereço são opcionais aqui e nulos no banco quando ausentes.
export type PedidoMercadoLivre = {
  id: number;
  status: string; // "paid" | "cancelled" | "confirmed" | "payment_required" | ... (ML define mais)
  date_created: string;
  total_amount: number;
  order_items: {
    // variation_id só vem quando o anúncio usa variações NATIVAS do ML. É o que distingue qual
    // variação foi vendida — sem ele, "MLB123" sozinho não diz se saiu o P ou o G.
    item: { id: string; title?: string; variation_id?: number | string | null };
    quantity: number;
    unit_price: number;
    // Tarifa de venda do ML por unidade (já com a parcela fixa), em reais.
    sale_fee?: number | null;
  }[];
  shipping?: {
    // Id do envio no Mercado Envios: é por ele que se chega ao status e à etiqueta (#45).
    id?: number | null;
    receiver_address?: {
      state?: { id?: string; name?: string };
      city?: { id?: string; name?: string };
    };
  };
  // nickname é público e quase sempre presente; first_name/last_name dependem de o comprador ter
  // preenchido o cadastro e nem sempre voltam (privacidade do ML) — daí os dois serem guardados
  // separados no banco em vez de um único "nome".
  buyer?: {
    id?: number;
    nickname?: string;
    first_name?: string;
    last_name?: string;
  };
};

// Pagamento da API do Mercado Pago (GET /v1/payments/{id}) — outra API, outro domínio, mesmo
// access_token do vendedor. É o recurso apontado pelas notificações do tópico "payments" (#44),
// cujo "resource" chega como "/collections/{id}".
//
// O vínculo com o pedido do Mercado Livre vem no objeto `order` — verificado contra a API com um
// pagamento real da conta conectada (02/09/2026): `order: { id: "2000018064235188", type:
// "mercadolibre" }`, e esse `id` é exatamente o `cod_venda` gravado localmente. Não há `order_id`
// no topo da resposta; o campo abaixo é só tolerância a respostas mais antigas. Um pagamento sem
// nenhum dos dois é cobrança avulsa do Mercado Pago, sem pedido do marketplace.
export type PagamentoMercadoPago = {
  id: number;
  status: string;
  status_detail?: string;
  order?: { id?: number | string; type?: string };
  order_id?: number | string;
};

// Corpo padrão de uma notificação (webhook) do Mercado Livre — mesmo formato para qualquer topic
// (orders_v2, shipments, items, items_prices...). O payload NÃO traz os dados do recurso, só a
// referência em "resource"; é preciso um GET separado para buscar o conteúdo (ver #43).
export type NotificacaoMercadoLivre = {
  _id: string;
  resource: string;
  user_id: number;
  topic: string;
  application_id: number;
  attempts: number;
  sent: string;
  received: string;
};

// Linha de notificacao_mercado_livre — histórico/auditoria devolvido por
// GET /api/integracoes/mercado-livre/eventos.
export type NotificacaoMercadoLivreLog = {
  id_notificacao_mercado_livre: number;
  codigo_notificacao_mercado_livre: string;
  topico_notificacao_mercado_livre: string;
  recurso_notificacao_mercado_livre: string;
  status_notificacao_mercado_livre: "processada" | "ignorada" | "erro";
  detalhe_notificacao_mercado_livre: string | null;
  recebida_em_notificacao_mercado_livre: Date | string;
};
// ==================== TABELA DE MEDIDAS (GUIA DE TAMANHOS) ====================
//
// Grade de tamanhos da conta, devolvida por POST /catalog/charts/search e GET /catalog/charts/{id}.
// Publicar em categoria de moda exige apontar para uma delas: SIZE_GRID_ID com o "id" da grade e
// SIZE_GRID_ROW_ID com o "id" da linha (formato "<chart_id>:<n>"), que já vem pronto aqui.
export type LinhaGradeMercadoLivre = {
  id: string;
  attributes?: { id: string; name?: string; values?: { id?: string; name?: string }[] }[];
};

export type GradeMercadoLivre = {
  id: string | number;
  names?: Record<string, string>;
  domain_id?: string;
  site_id?: string;
  type?: string;
  seller_id?: number;
  measure_type?: string;
  main_attribute_id?: string;
  attributes?: { id: string; name?: string; values?: { id?: string; name?: string }[] }[];
  rows?: LinhaGradeMercadoLivre[];
};

// ==================== PROMOÇÕES (/seller-promotions, #51) ====================
//
// Formatos lidos de forma tolerante: a documentação do ML diverge entre regiões e versões, e os
// campos opcionais variam por tipo de promoção. Ver seção 16 de
// documentação/referencias-api-mercado-livre/regras-e-uso-da-api.md.

// Uma promoção de um item, como devolvida por GET /seller-promotions/items/{id}.
export type PromocaoItemMercadoLivre = {
  id?: string | null;
  ref_id?: string | null;
  type: string;
  sub_type?: string | null;
  status: string;
  name?: string | null;
  price?: number | null;
  original_price?: number | null;
  min_discounted_price?: number | null;
  max_discounted_price?: number | null;
  suggested_discounted_price?: number | null;
  offer_id?: string | null;
  start_date?: string | null;
  finish_date?: string | null;
  // Só em oferta relâmpago (LIGHTNING). No convite é a faixa de unidades que o ML aceita reservar
  // ({ min, max }); depois da adesão pode vir só o número reservado. Ver seção 16 da referência.
  stock?: EstoquePromocaoMercadoLivre;
};

export type EstoquePromocaoMercadoLivre = number | { min?: number | null; max?: number | null } | null;

// Campanha disponível para a conta: GET /seller-promotions/users/{id}.
export type CampanhaMercadoLivre = {
  id: string;
  type: string;
  sub_type?: string | null;
  status: string;
  name?: string | null;
  start_date?: string | null;
  finish_date?: string | null;
  deadline_date?: string | null;
};

// Item de uma campanha: GET /seller-promotions/promotions/{id}/items.
export type ItemCampanhaMercadoLivre = {
  id: string;
  status: string;
  price?: number | null;
  original_price?: number | null;
  min_discounted_price?: number | null;
  max_discounted_price?: number | null;
  suggested_discounted_price?: number | null;
  offer_id?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  stock?: EstoquePromocaoMercadoLivre;
};

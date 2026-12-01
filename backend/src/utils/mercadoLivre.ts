import axios, { AxiosError } from "axios";
import { gunzipSync } from "node:zlib";
import { db } from "./banco.js";
import { criptografarTexto, descriptografarTexto } from "./criptografia.js";
import { comCacheML, esquecerCacheML, HORA, MINUTO } from "./cacheML.js";
import { AtributoCategoriaMercadoLivre, CampanhaMercadoLivre, ItemCampanhaMercadoLivre, PromocaoItemMercadoLivre, DadosTokenMercadoLivre, ConfiguracaoMercadoLivre, ErroMercadoLivre, GradeMercadoLivre, NoArvoreCategoriaMercadoLivre, PagamentoMercadoPago, PedidoMercadoLivre, TokensMercadoLivre } from "../models/mercadoLivre.js";
import { ConfiguracaoSistema } from "../models/configuracao.js";

const mercadoLivreApiUrl = "https://api.mercadolibre.com";
// Pagamentos vivem em outra API (Mercado Pago), em outro domínio — o access_token do vendedor é
// o mesmo, mas a URL base não: montar /v1/payments sobre mercadoLivreApiUrl devolve 404.
const mercadoPagoApiUrl = "https://api.mercadopago.com";
const mercadoLivreAuthUrl = "https://auth.mercadolivre.com.br/authorization";

// ======================= TIPAGENS =====================


// ====================================================================================
// ======================= FUNÇÕES DE AUTENTICAÇÃO E CONFIGURAÇÃO =====================
// ====================================================================================

// As credenciais da aplicação ML vivem só no banco (tela de Configurações).
// Nada de variável de ambiente aqui: o .env cuida apenas de banco, JWT e infraestrutura.
const obterConfiguracaoToken = async (): Promise<DadosTokenMercadoLivre> => {
  const linhas = (await db.query(
    `select
       client_id_ml_configuracao_sistema,
       client_secret_ml_configuracao_sistema,
       redirect_uri_ml_configuracao_sistema
     from configuracao_sistema where id_configuracao_sistema = 1`,
  )) as Pick<
    ConfiguracaoSistema,
    | "client_id_ml_configuracao_sistema"
    | "client_secret_ml_configuracao_sistema"
    | "redirect_uri_ml_configuracao_sistema"
  >[];

  const linha = linhas[0];
  const clientId = linha?.client_id_ml_configuracao_sistema;
  const secretCriptografado = linha?.client_secret_ml_configuracao_sistema;
  const clientSecret = secretCriptografado ? descriptografarTexto(secretCriptografado) : null;
  const redirectUri = linha?.redirect_uri_ml_configuracao_sistema || undefined;

  if (!clientId || !clientSecret) {
    throw new Error("Cadastre o Client ID e o Client Secret do Mercado Livre em Configurações");
  }

  return { clientId, clientSecret, redirectUri };
};

// Converte erros do Axios em um erro padronizado para os controllers responderem corretamente.
// Num 400 de validação o campo "message" traz só a chave interna do ML ("body.required_fields",
// "validation_error"), que não diz nada a quem está cadastrando: o motivo real está em "cause", uma
// lista com uma entrada por problema encontrado. Junta essas entradas numa frase — é isso que o
// frontend mostra. Sem isso o usuário via "body.required_fields" e não tinha como saber o que
// faltava.
const descreverErroMercadoLivre = (dados: unknown): string | null => {
  const corpo = dados as { message?: unknown; cause?: unknown; error?: unknown } | undefined;
  const causa = corpo?.cause;

  const motivos = (Array.isArray(causa) ? causa : causa ? [causa] : [])
    .map((item) => {
      if (typeof item === "string") return item;
      const obj = item as { message?: unknown; code?: unknown } | null;
      const texto = [obj?.message, obj?.code].find((v) => typeof v === "string" && v.trim());
      // Traduz causa por causa: na frase já juntada, a primeira tradução que casasse substituiria
      // a mensagem inteira e apagaria as outras causas (GTIN + título curto vêm juntos, por exemplo).
      return typeof texto === "string" ? traduzirMensagemErroML(texto.trim()) ?? texto.trim() : null;
    })
    .filter((texto): texto is string => !!texto);

  // Repetido é comum: um campo faltando gera uma entrada por variação do anúncio.
  const unicos = [...new Set(motivos)];
  if (unicos.length > 0) return unicos.join(" | ");

  // Alguns recursos mandam em "message" só um código ("BODY_INVALID_FIELDS") e a frase em "error"
  // ("The field family name is invalid"). A frase diz o que houve; o código, não.
  if (typeof corpo?.message === "string" && /^[A-Z0-9_]+$/.test(corpo.message.trim()) && typeof corpo.error === "string" && corpo.error.trim()) {
    return corpo.error.trim();
  }

  return typeof corpo?.message === "string" && corpo.message.trim() ? corpo.message : null;
};

const tratarErroMercadoLivre = (error: unknown): never => {
  const axiosError = error as AxiosError;

  if (axiosError.response) {
    const dados = axiosError.response.data;
    const descricao = descreverErroMercadoLivre(dados);
    const mensagem = traduzirMensagemErroML(descricao) ?? descricao ?? "Erro na API do Mercado Livre";

    // O corpo inteiro no log: a frase montada perde campos do "cause" (references, cause_id) que
    // são o que permite descobrir qual atributo o ML recusou.
    console.error("Erro do Mercado Livre:", JSON.stringify(dados));

    const erro: ErroMercadoLivre = {
      status: axiosError.response.status,
      message: mensagem,
      // details.message é o que o frontend exibe — vai a frase legível, não a chave interna.
      details: dados && typeof dados === "object" ? { ...dados, message: mensagem } : dados,
    };

    throw erro;
  }

  throw error;
};

// Monta o body no formato exigido pelo OAuth do Mercado Livre: application/x-www-form-urlencoded.
const criarCorpoFormulario = (dados: Record<string, string>) => {
  const corpo = new URLSearchParams();

  Object.entries(dados).forEach(([chave, valor]) => {
    corpo.append(chave, valor);
  });

  return corpo;
};

const calcularDataExpiracao = (expiresIn: number) => {
  return new Date(Date.now() + expiresIn * 1000);
};

const tokenEstaValido = (expiresAt: Date | string | null) => {
  if (!expiresAt) {
    return false;
  }

  const dataExpiracao = new Date(expiresAt).getTime();
  const margemSeguranca = 60 * 1000;

  return dataExpiracao > Date.now() + margemSeguranca;
};

// Faz a requisição base de token; authorization_code e refresh_token usam o mesmo endpoint.
const requisitarTokenMercadoLivre = async (
  corpo: URLSearchParams,
): Promise<TokensMercadoLivre> => {
  try {
    const resposta = await axios.post<TokensMercadoLivre>(
      `${mercadoLivreApiUrl}/oauth/token`,
      corpo,
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
      },
    );

    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Os tokens do ML são gravados cifrados (AES-256-GCM, mesma chave do client_secret). Até a
// implementação disso eles ficavam em texto puro, então a leitura aceita os dois formatos: só o que
// tem o prefixo "v1:" do criptografarTexto passa pelo decrypt; valor legado volta como está e é
// regravado cifrado no próximo refresh, sem exigir reconectar o Mercado Livre na mão.
const lerTokenArmazenado = (valor: string | null): string | null => {
  if (!valor) return null;
  if (!valor.startsWith("v1:")) return valor;
  return descriptografarTexto(valor);
};

// Salva o token novo no banco e apaga o antigo caso ele exista.
export const salvarTokensMercadoLivre = async (tokens: TokensMercadoLivre) => {
  const expiresAt = calcularDataExpiracao(tokens.expires_in);

  await db.query(
    `insert into token_mercado_livre (
      id_token_mercado_livre,
      id_usuario_token_mercado_livre,
      access_key_token_mercado_livre,
      refresh_key_token_mercado_livre,
      tipo_token_mercado_livre,
      escopo_token_mercado_livre,
      data_expiracao_token_mercado_livre,
      status_token_mercado_livre
    ) values (?, ?, ?, ?, ?, ?, ?, 'conectado')
    on duplicate key update
      id_usuario_token_mercado_livre = values(id_usuario_token_mercado_livre),
      access_key_token_mercado_livre = values(access_key_token_mercado_livre),
      refresh_key_token_mercado_livre = values(refresh_key_token_mercado_livre),
      tipo_token_mercado_livre = values(tipo_token_mercado_livre),
      escopo_token_mercado_livre = values(escopo_token_mercado_livre),
      data_expiracao_token_mercado_livre = values(data_expiracao_token_mercado_livre),
      status_token_mercado_livre = values(status_token_mercado_livre)`,
    [
      1,
      tokens.user_id,
      criptografarTexto(tokens.access_token),
      criptografarTexto(tokens.refresh_token),
      tokens.token_type,
      tokens.scope,
      expiresAt,
    ],
  );

  return { ...tokens, expires_at: expiresAt };
};

export const buscarConfiguracaoMercadoLivre = async () => {
  const linhas = (await db.query(
    `select
      id_token_mercado_livre,
      id_usuario_token_mercado_livre,
      access_key_token_mercado_livre,
      refresh_key_token_mercado_livre,
      tipo_token_mercado_livre,
      escopo_token_mercado_livre,
      data_expiracao_token_mercado_livre,
      status_token_mercado_livre
    from token_mercado_livre
    where id_token_mercado_livre = ?`,
    [1],
  )) as ConfiguracaoMercadoLivre[];

  const linha = linhas[0];
  if (!linha) return null;

  return {
    ...linha,
    access_key_token_mercado_livre: lerTokenArmazenado(linha.access_key_token_mercado_livre),
    refresh_key_token_mercado_livre: lerTokenArmazenado(linha.refresh_key_token_mercado_livre),
  };
};

// Gera o link que o vendedor tem que abrir pra liberar a aplicação de usar sua conta através da api. ( A aplicação é configurada no ML, é lá também que o escopo de uso é definido, além dos endpoints que o mercado livre vai enviar os dados )
export const gerarUrlAutorizacaoMercadoLivre = async (state?: string) => {
  const { clientId, redirectUri } = await obterConfiguracaoToken();

  if (!redirectUri) {
    throw new Error("Cadastre a Redirect URI do Mercado Livre em Configurações");
  }

  const parametros = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
  });

  if (state) {
    parametros.append("state", state);
  }

  return `${mercadoLivreAuthUrl}?${parametros.toString()}`;
};

// O mercado livre, depois que o usuário permite o uso de sua conta, retorna um code via url, ele deve ser trocado pelo token de acesso que será usado em todas as requisições à API
export const trocarCodigoPorTokenMercadoLivre = async (
  codigoAutorizacao: string,
) => {
  const { clientId, clientSecret, redirectUri } = await obterConfiguracaoToken();

  if (!redirectUri) {
    throw new Error("Configure ML_REDIRECT_URI no .env");
  }

  const corpo = criarCorpoFormulario({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    code: codigoAutorizacao,
    redirect_uri: redirectUri,
  });

  const tokens = await requisitarTokenMercadoLivre(corpo);
  return salvarTokensMercadoLivre(tokens);
};

const renovarTokenNoMercadoLivre = async (refreshToken: string) => {
  const { clientId, clientSecret } = await obterConfiguracaoToken();

  const corpo = criarCorpoFormulario({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });

  const tokens = await requisitarTokenMercadoLivre(corpo);
  return salvarTokensMercadoLivre(tokens);
};

// Renovação em andamento, compartilhada entre chamadores concorrentes. O ML troca o refresh token a
// cada uso: duas renovações paralelas com o mesmo refresh token fazem a segunda receber
// invalid_grant e derrubam a conexão — uma rajada de webhooks perto da expiração bastava (#56).
let renovacaoEmAndamento: ReturnType<typeof renovarTokenNoMercadoLivre> | null = null;

export const renovarTokenMercadoLivre = (refreshToken: string) => {
  if (!renovacaoEmAndamento) {
    renovacaoEmAndamento = renovarTokenNoMercadoLivre(refreshToken).finally(() => {
      renovacaoEmAndamento = null;
    });
  }
  return renovacaoEmAndamento;
};

// Refresh token já guardado, para a renovação manual não precisar recebê-lo do cliente.
export const obterRefreshTokenArmazenado = async () => {
  const configuracao = await buscarConfiguracaoMercadoLivre();
  const refreshToken = configuracao?.refresh_key_token_mercado_livre;

  if (!refreshToken) {
    throw { status: 400, message: "Conecte o Mercado Livre pelo OAuth em Configurações" };
  }

  return refreshToken;
};

// Usa access_token válido do banco; se expirou, renova e salva novo refresh_token.
export const obterTokenAcessoMercadoLivre = async (refreshToken?: string) => {
  const configuracao = await buscarConfiguracaoMercadoLivre();

  if (
    configuracao?.access_key_token_mercado_livre &&
    !refreshToken &&
    tokenEstaValido(configuracao.data_expiracao_token_mercado_livre)
  ) {
    return configuracao.access_key_token_mercado_livre;
  }

  const refreshTokenAtual = refreshToken || configuracao?.refresh_key_token_mercado_livre;

  if (!refreshTokenAtual) {
    throw new Error("Conecte o Mercado Livre pelo OAuth em Configurações");
  }

  const tokens = await renovarTokenMercadoLivre(refreshTokenAtual);
  return tokens.access_token;
};

export const buscarUsuarioMercadoLivre = async (accessToken: string) => {
  try {
    return await comCacheML(accessToken, "/users/me", 5 * MINUTO, async () => {
      const resposta = await axios.get(`${mercadoLivreApiUrl}/users/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      return resposta.data;
    });
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

// =============================================================
// ======================= FUNÇÕES DE AÇÃO =====================
// =============================================================

// Busca todos os IDs de anúncios do vendedor para um dado status, com paginação automática.
const listarIdsPorStatus = async (
  accessToken: string,
  idUsuario: string | number,
  status: "active" | "paused" | "closed",
): Promise<string[]> => {
  const ids: string[] = [];
  const LIMITE = 50;
  let offset = 0;

  while (true) {
    const resposta = await axios.get(
      `${mercadoLivreApiUrl}/users/${idUsuario}/items/search`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { status, limit: LIMITE, offset },
      },
    );

    const resultados: string[] = resposta.data?.results ?? [];
    ids.push(...resultados);

    const total: number = resposta.data?.paging?.total ?? 0;
    offset += LIMITE;

    if (offset >= total || resultados.length === 0) break;
  }

  return ids;
};

// Lista todos os anúncios do vendedor (ativos, pausados e encerrados) com paginação completa.
export const listarAnunciosMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
) => {
  try {
    const [ativos, pausados, encerrados] = await Promise.all([
      listarIdsPorStatus(accessToken, idUsuario, "active"),
      listarIdsPorStatus(accessToken, idUsuario, "paused"),
      listarIdsPorStatus(accessToken, idUsuario, "closed"),
    ]);

    const todos = [...ativos, ...pausados, ...encerrados];
    return { results: todos };
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

// Busca pedidos do vendedor via GET /orders/search, paginado (limit 50, igual ao resto do
// arquivo). Ao contrário de /items/search, aqui os resultados já vêm completos (order_items,
// shipping, total_amount) — não é preciso um segundo GET por pedido.
// order.status filtra no servidor; usado para trazer só "paid" e "cancelled" (as únicas situações
// que #23/#38 tratam — os demais status são etapas intermediárias do pedido, sem baixa de estoque).
export const buscarPedidosMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
  status: "paid" | "cancelled",
  desde?: Date,
): Promise<PedidoMercadoLivre[]> => {
  try {
    const pedidos: PedidoMercadoLivre[] = [];
    const LIMITE = 50;
    let offset = 0;

    while (true) {
      const resposta = await axios.get(`${mercadoLivreApiUrl}/orders/search`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          seller: idUsuario,
          "order.status": status,
          ...(desde ? { "order.date_created.from": desde.toISOString() } : {}),
          sort: "date_desc",
          limit: LIMITE,
          offset,
        },
      });

      const resultados: PedidoMercadoLivre[] = resposta.data?.results ?? [];
      pedidos.push(...resultados);

      const total: number = resposta.data?.paging?.total ?? 0;
      offset += LIMITE;

      if (offset >= total || resultados.length === 0) break;
    }

    return pedidos;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Busca um único pedido pelo id (GET /orders/{id}) — usado pelo webhook de notificações (#43), que
// só recebe a referência do recurso ("resource": "/orders/123"), nunca o pedido completo.
// ===================== NOTA FISCAL E ETIQUETA (#45) =====================
// Verificado contra a conta real em 02/10/2026 — ver seção 14 de
// documentação/referencias-api-mercado-livre/regras-e-uso-da-api.md.

export type NotaFiscalMercadoLivre = {
  id: number;
  status: string; // "authorized" quando a SEFAZ autorizou
  invoice_number?: number | string;
  attributes?: { danfe_location?: string | null; xml_location?: string | null };
};

// Nota emitida pelo Faturador para o pedido. 404 é o estado normal enquanto ela não sai: devolve
// null em vez de erro.
export const buscarNotaFiscalPedidoMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
  idPedido: string | number,
): Promise<NotaFiscalMercadoLivre | null> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/users/${idUsuario}/invoices/orders/${idPedido}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return resposta.data;
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return null;
    return tratarErroMercadoLivre(error);
  }
};

// Pede ao Faturador a nota do pedido: ele monta a nota com os dados fiscais do SKU e o certificado
// que já estão no ML. Vão todos os pedidos do carrinho, que saem numa nota só. Emite de verdade na
// SEFAZ: só chamar a pedido do usuário.
export const emitirNotaFiscalMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
  idsPedidos: number[],
): Promise<void> => {
  try {
    await axios.post(
      `${mercadoLivreApiUrl}/users/${idUsuario}/invoices/orders`,
      { orders: idsPedidos },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Ids de todos os pedidos de um carrinho.
export const buscarPedidosDoCarrinhoML = async (accessToken: string, idCarrinho: string | number): Promise<number[]> => {
  try {
    const resposta = await axios.get<{ orders?: { id: number }[] }>(`${mercadoLivreApiUrl}/packs/${idCarrinho}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return (resposta.data.orders ?? []).map((o) => Number(o.id));
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Binário de um caminho da API (danfe_location da nota). O ML responde o PDF com Content-Type
// application/json; quem chama serve como PDF.
export const baixarArquivoMercadoLivre = async (accessToken: string, caminho: string): Promise<Buffer> => {
  try {
    const url = caminho.startsWith("http") ? caminho : `${mercadoLivreApiUrl}${caminho}`;
    const resposta = await axios.get(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      responseType: "arraybuffer",
    });
    return Buffer.from(resposta.data);
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

export type EnvioMercadoLivre = {
  id: number;
  status: string; // pending, handling, ready_to_ship, shipped, delivered, cancelled...
  substatus?: string | null;
  logistic?: { type?: string | null; mode?: string | null };
  // Dia em que o ML libera um envio retido (pending/buffered).
  lead_time?: { buffering?: { date?: string | null } | null };
  destination?: { shipping_address?: { city?: { name?: string }; state?: { id?: string }; country?: { id?: string } } };
};

export const buscarEnvioMercadoLivre = async (accessToken: string, idEnvio: string | number): Promise<EnvioMercadoLivre> => {
  try {
    // x-format-new: formato atual, com o tipo logístico dentro de "logistic".
    const resposta = await axios.get(`${mercadoLivreApiUrl}/shipments/${idEnvio}`, {
      headers: { Authorization: `Bearer ${accessToken}`, "x-format-new": "true" },
    });
    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Prazo para o vendedor despachar. 404 quando o envio não tem prazo.
export const buscarPrazoEnvioML = async (accessToken: string, idEnvio: string | number): Promise<string | null> => {
  try {
    const resposta = await axios.get<{ expected_date?: string | null }>(`${mercadoLivreApiUrl}/shipments/${idEnvio}/sla`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return resposta.data.expected_date ?? null;
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return null;
    return tratarErroMercadoLivre(error);
  }
};

// Pedidos de um envio (mais de um quando é carrinho).
export const buscarPedidosDoEnvioML = async (accessToken: string, idEnvio: string | number): Promise<string[]> => {
  try {
    const resposta = await axios.get<{ order_id?: number }[]>(`${mercadoLivreApiUrl}/shipments/${idEnvio}/items`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return [...new Set(resposta.data.flatMap((i) => (i.order_id ? [String(i.order_id)] : [])))];
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Quanto o vendedor pagou pelo envio (frete grátis bancado por ele, já com o subsídio do ML).
// Devolve null quando a resposta não traz o remetente.
export const buscarCustoEnvioVendedorML = async (accessToken: string, idEnvio: string | number): Promise<number | null> => {
  try {
    const resposta = await axios.get<{ senders?: { cost?: number }[] }>(`${mercadoLivreApiUrl}/shipments/${idEnvio}/costs`, {
      headers: { Authorization: `Bearer ${accessToken}`, "x-format-new": "true" },
    });
    const custo = resposta.data.senders?.[0]?.cost;
    return typeof custo === "number" ? custo : null;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// ===================== VISITAS =====================
// Só leitura. O ML conta visitas por MLB (cada variação de família é um MLB), uma consulta por item
// (pedir vários ids devolve "maximum amount of items to query is 1"), em dias UTC fechados: o dia
// de hoje ainda não entra. Verificado na conta real em 28/11/2026.
type JanelaVisitasML = { total_visits?: number; results?: { date: string; total: number }[] };

const buscarJanelaVisitasML = async (accessToken: string, id: string, dias: number) => {
  try {
    const { data } = await axios.get<JanelaVisitasML>(`${mercadoLivreApiUrl}/items/${id}/visits/time_window`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { last: dias, unit: "day" },
    });
    return data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Visitas por dia de um MLB nos últimos `dias` dias fechados.
export const buscarVisitasDiariasML = async (accessToken: string, id: string, dias: number) =>
  ((await buscarJanelaVisitasML(accessToken, id, dias)).results ?? []).map((r) => ({ data: r.date.slice(0, 10), visitas: Number(r.total) || 0 }));

// Total de visitas de cada MLB nos últimos `dias` dias fechados, poucas consultas por vez.
const CONSULTAS_VISITAS_SIMULTANEAS = 5;
export const buscarVisitasItensML = async (accessToken: string, ids: string[], dias: number) => {
  const visitas = new Map<string, number>();
  for (let i = 0; i < ids.length; i += CONSULTAS_VISITAS_SIMULTANEAS) {
    await Promise.all(
      ids.slice(i, i + CONSULTAS_VISITAS_SIMULTANEAS).map(async (id) => {
        try {
          visitas.set(id, Number((await buscarJanelaVisitasML(accessToken, id, dias)).total_visits) || 0);
        } catch (error) {
          // Item encerrado ou removido no ML não derruba o lote; token, permissão e limite derrubam.
          const status = (error as { status?: number })?.status;
          if (status === 401 || status === 403 || status === 429 || !status) throw error;
          visitas.set(id, 0);
        }
      }),
    );
  }
  return visitas;
};

// PDF da etiqueta. Atenção: baixar a etiqueta é o que o ML entende como "impressa" — pode mudar o
// substatus do envio de ready_to_print para printed. Só chamar a pedido do usuário.
export const baixarEtiquetaMercadoLivre = async (accessToken: string, idEnvio: string | number): Promise<Buffer> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/shipment_labels`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { shipment_ids: idEnvio, response_type: "pdf" },
      responseType: "arraybuffer",
    });
    return Buffer.from(resposta.data);
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// ===================== DADOS FISCAIS DO SKU (#61) =====================
// O Faturador emite a nota a partir dos dados fiscais do SKU ligado ao anúncio. Leitura verificada
// na conta real em 02/10/2026; escrita pela documentação — ver seção 15 da referência da API.

export type InformacaoFiscalML = {
  sku: string;
  title?: string;
  type?: string;
  measurement_unit?: string;
  cost?: number;
  tax_information: {
    ncm?: string | null;
    cest?: string | null;
    csosn?: string | null;
    ean?: string | null;
    origin_type?: string | null;
    origin_detail?: string | null;
    gross_weight?: number | null;
    net_weight?: number | null;
  };
};

const statusDoErro = (error: unknown) => (error as AxiosError).response?.status;

export const buscarInformacaoFiscalSkuML = async (accessToken: string, sku: string): Promise<InformacaoFiscalML | null> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/items/fiscal_information/${encodeURIComponent(sku)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return resposta.data;
  } catch (error) {
    if (statusDoErro(error) === 404) return null;
    return tratarErroMercadoLivre(error);
  }
};

// SKU fiscal ligado ao anúncio (e os dados dele). null quando o anúncio ainda não tem nenhum.
export const buscarInformacaoFiscalItemML = async (
  accessToken: string,
  idItem: string,
): Promise<{ sku: InformacaoFiscalML | null } | null> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/items/${idItem}/fiscal_information/detail`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return resposta.data;
  } catch (error) {
    if (statusDoErro(error) === 404) return null;
    return tratarErroMercadoLivre(error);
  }
};

// Este recurso responde "Many errors. N embedded errors" e põe o motivo real em "fields". Um deles
// não depende do envio: "tax_payer_type" é exigido quando a CONTA não tem cadastro fiscal de empresa
// (visto em 02/10/2026 num usuário de teste, CPF sem dados de empresa — nenhum valor no corpo muda
// o erro). Esse vira uma mensagem que diz o que fazer; os demais trazem campo e motivo.
const erroDadosFiscaisML = (error: unknown): never => {
  const campos = ((error as AxiosError).response?.data as { fields?: { field?: string; message?: string }[] } | undefined)?.fields ?? [];
  if (campos.some((c) => c.field === "tax_payer_type")) {
    throw {
      status: 400,
      message: "a conta do Mercado Livre não tem cadastro fiscal de empresa (Faturador); cadastre os dados fiscais da empresa no Mercado Livre",
    };
  }
  if (campos.length > 0) {
    console.error("Erro do Mercado Livre:", JSON.stringify((error as AxiosError).response?.data));
    throw { status: (error as AxiosError).response?.status ?? 400, message: campos.map((c) => `${c.field}: ${c.message}`).join("; ") };
  }
  return tratarErroMercadoLivre(error);
};

export const salvarInformacaoFiscalSkuML = async (
  accessToken: string,
  dados: InformacaoFiscalML,
  existe: boolean,
): Promise<void> => {
  try {
    const headers = { Authorization: `Bearer ${accessToken}` };
    if (existe) {
      await axios.put(`${mercadoLivreApiUrl}/items/fiscal_information/${encodeURIComponent(dados.sku)}`, dados, { headers });
    } else {
      await axios.post(`${mercadoLivreApiUrl}/items/fiscal_information`, dados, { headers });
    }
  } catch (error) {
    erroDadosFiscaisML(error);
  } finally {
    esquecerCacheML("fiscal:");
  }
};

export const vincularSkuFiscalItemML = async (
  accessToken: string,
  sku: string,
  idItem: string,
  idVariacao?: string | null,
): Promise<void> => {
  try {
    await axios.post(
      `${mercadoLivreApiUrl}/items/fiscal_information/items`,
      { sku, item_id: idItem, ...(idVariacao ? { variation_id: Number(idVariacao) } : {}) },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  } catch (error) {
    erroDadosFiscaisML(error);
  } finally {
    esquecerCacheML("fiscal:");
  }
};

export const buscarPedidoMercadoLivrePorId = async (
  accessToken: string,
  idPedido: string | number,
): Promise<PedidoMercadoLivre> => {
  try {
    const resposta = await axios.get<PedidoMercadoLivre>(`${mercadoLivreApiUrl}/orders/${idPedido}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Busca um pagamento na API do Mercado Pago (GET /v1/payments/{id}) — usado pelo webhook do tópico
// "payments" (#44), que só recebe a referência "/collections/{id}". O id da collection é o id do
// pagamento.
export const buscarPagamentoMercadoPago = async (
  accessToken: string,
  idPagamento: string | number,
): Promise<PagamentoMercadoPago> => {
  try {
    const resposta = await axios.get<PagamentoMercadoPago>(`${mercadoPagoApiUrl}/v1/payments/${idPagamento}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Busca os dados completos de um anúncio pelo código MLB-XXXXXX retornado pelo Mercado Livre.
export const buscarAnuncioMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
) => {
  try {
    const resposta = await axios.get(
      `${mercadoLivreApiUrl}/items/${codigoAnuncio}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    return resposta.data;
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

// Atualiza um anúncio existente no Mercado Livre. PUT /items/{id} aceita title, price,
// available_quantity, status e variations. ML exige enviar TODOS os ids de variação no array,
// senão as ausentes são removidas. Sucesso retorna o item atualizado (title, attributes, warnings).
// Renomeia a família User Products direto no recurso da família (testes de 02/10/2026): em
// conta de teste o PUT /items com family_name foi recusado sempre ("The field family name is
// invalid"), e este recurso aceitou. É o segundo caminho, tentado só quando o primeiro recusa.
export const renomearFamiliaUserProductsML = async (accessToken: string, familyId: string | number, nome: string) => {
  try {
    const resposta = await axios.put(
      `${mercadoLivreApiUrl}/user-products-families/${familyId}`,
      { family_name: nome },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// 409 "conflict" (KvsException) é o ML ainda gravando uma alteração anterior do mesmo item — visto
// em 02/10/2026 logo depois de renomear a família. Não é recusa: esperar e repetir resolve.
const TENTATIVAS_CONFLITO = 3;
const ESPERA_CONFLITO_MS = 4000;

export const atualizarAnuncioMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
  payload: Record<string, unknown>,
) => {
  for (let tentativa = 1; ; tentativa++) {
    try {
      const resposta = await axios.put(
        `${mercadoLivreApiUrl}/items/${codigoAnuncio}`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );

      return resposta.data;
    } catch (error) {
      const resposta = (error as AxiosError).response;
      const conflito = resposta?.status === 409 && /conflict/i.test(JSON.stringify(resposta.data ?? ""));
      if (conflito && tentativa < TENTATIVAS_CONFLITO) {
        await new Promise((ok) => setTimeout(ok, ESPERA_CONFLITO_MS * tentativa));
        continue;
      }
      return tratarErroMercadoLivre(error);
    }
  }
};

// Exclui de vez um item no Mercado Livre. A API não tem DELETE /items: a exclusão é um PUT com
// { deleted: "true" }, e só é aceita depois que o item já está com status "closed" — encerrar e
// excluir são duas chamadas separadas, nessa ordem. É irreversível.
//
// O 409 "item optimistic locking error" é esperado quando o encerramento ainda não terminou de
// propagar do lado do ML; a própria documentação manda esperar alguns segundos e repetir, então a
// retentativa acontece aqui e não vira erro para o usuário.
export const excluirAnuncioMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
): Promise<void> => {
  const TENTATIVAS = 3;
  const ESPERA_MS = 3000;

  for (let tentativa = 1; ; tentativa++) {
    try {
      await axios.put(
        `${mercadoLivreApiUrl}/items/${codigoAnuncio}`,
        { deleted: "true" },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        },
      );
      return;
    } catch (error) {
      const status = (error as AxiosError).response?.status;

      // Já não existe no ML (o próprio ML descarta itens encerrados depois de um tempo): o efeito
      // desejado está alcançado, não há o que excluir.
      if (status === 404) return;

      if (status === 409 && tentativa < TENTATIVAS) {
        await new Promise((resolver) => setTimeout(resolver, ESPERA_MS));
        continue;
      }

      return tratarErroMercadoLivre(error);
    }
  }
};

// Cria um anúncio novo no Mercado Livre (POST /items). Aceita os mesmos campos usados em
// atualizarAnuncioMercadoLivre mais os obrigatórios de criação (category_id, currency_id,
// buying_mode, condition, listing_type_id). Sucesso retorna o item completo, incluindo "id" (MLB),
// "permalink" e, se houver variações, "variations[].id" (usados para persistir localmente).
export const criarAnuncioMercadoLivre = async (
  accessToken: string,
  payload: Record<string, unknown>,
) => {
  try {
    const resposta = await axios.post(
      `${mercadoLivreApiUrl}/items`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Tarifa real de venda, direto do ML: GET /sites/MLB/listing_prices?price=&listing_type_id=.
// Responde com sale_fee_amount já composto (percentual da categoria + parcela fixa por unidade),
// que é o que a conta local com percentual chumbado errava — o fixo pesa justamente nos itens
// baratos, onde a margem é mais apertada. category_id importa: o percentual varia por categoria.
export const buscarTarifaMercadoLivre = async (
  accessToken: string,
  preco: number,
  listingTypeId: string,
  categoryId?: string | null,
) => {
  try {
    return await comCacheML(accessToken, `tarifa:${preco}|${listingTypeId}|${categoryId ?? ""}`, HORA, async () => {
      const resposta = await axios.get(`${mercadoLivreApiUrl}/sites/MLB/listing_prices`, {
        params: {
          price: preco,
          listing_type_id: listingTypeId,
          ...(categoryId ? { category_id: categoryId } : {}),
        },
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      // Com listing_type_id o ML responde um objeto; sem ele, um array com todos os tipos.
      const dados = Array.isArray(resposta.data) ? resposta.data[0] : resposta.data;

      if (!dados || typeof dados.sale_fee_amount !== "number") {
        throw { status: 502, message: "Mercado Livre não retornou a tarifa de venda" };
      }

      return {
        tarifa: dados.sale_fee_amount as number,
        detalhes: dados.sale_fee_details ?? null,
      };
    });
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Frete que o vendedor paga por uma venda: GET /users/{id}/shipping_options/free. As dimensões vão
// como altura x largura x comprimento (cm), peso (g), todos inteiros. Sem contexto suficiente o ML
// responde list_cost 0, que não é frete grátis: vira null. Verificado na conta real em 30/11/2026: bate
// com senders[].cost das vendas, e abaixo de R$ 79 o vendedor também paga (a tarifa não traz fixo).
export const buscarFreteVendedorMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
  dados: {
    preco: number;
    listingTypeId: string;
    altura: number;
    largura: number;
    comprimento: number;
    peso: number;
  },
): Promise<number | null> => {
  try {
    return await comCacheML(accessToken, `frete:${idUsuario}|${JSON.stringify(dados)}`, HORA, async () => {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const { data: preferencias } = await axios.get<{
        logistics?: { mode?: string; types?: { type?: string; default?: boolean }[] }[];
      }>(`${mercadoLivreApiUrl}/users/${idUsuario}/shipping_preferences`, { headers });
      const tipos = preferencias.logistics?.find((l) => l.mode === "me2")?.types ?? [];
      const tipoLogistico = (tipos.find((t) => t.default) ?? tipos[0])?.type;

      const { data } = await axios.get<{ coverage?: { all_country?: { list_cost?: number } } }>(
        `${mercadoLivreApiUrl}/users/${idUsuario}/shipping_options/free`,
        {
          headers,
          params: {
            dimensions: `${Math.ceil(dados.altura)}x${Math.ceil(dados.largura)}x${Math.ceil(dados.comprimento)},${Math.ceil(dados.peso)}`,
            item_price: dados.preco,
            listing_type_id: dados.listingTypeId,
            mode: "me2",
            condition: "new",
            ...(tipoLogistico ? { logistic_type: tipoLogistico } : {}),
            verbose: true,
          },
        },
      );
      return data.coverage?.all_country?.list_cost || null;
    });
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Pergunta ao ML se o payload de criação passaria, sem criar nada (POST /items/validate). Responde
// 204 quando passaria; 400 traz a mesma lista de causas que um POST /items devolveria.
// Vale só para criação: não existe dry-run para PUT /items/{id} nem para mudança de status.
//
// Um 400 nem sempre é reprovação: o validate devolve 400 também quando todas as causas são
// "type": "warning" (atributo read-only ignorado, frete grátis obrigatório adicionado, conta sem
// modo de envio me1) — coisas que o POST /items aceitaria, apenas avisando. Verificado contra a
// conta em 28/08/2026. Tratar isso como erro reprovaria em homologação um anúncio que publicaria
// sem problema, então só as causas com "type": "error" derrubam a validação; as demais voltam como
// avisos para serem mostrados junto do "passaria".
export const validarAnuncioMercadoLivre = async (
  accessToken: string,
  payload: Record<string, unknown>,
): Promise<AvisoMercadoLivre[]> => {
  try {
    await axios.post(
      `${mercadoLivreApiUrl}/items/validate`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    return [];
  } catch (error) {
    const dados = (error as AxiosError).response?.data as { cause?: unknown } | undefined;
    const causas = Array.isArray(dados?.cause) ? dados.cause : [];

    const somenteAvisos =
      causas.length > 0 &&
      causas.every((c) => (c as { type?: unknown })?.type === "warning");

    if (somenteAvisos) {
      console.warn("Validação do Mercado Livre com avisos:", JSON.stringify(dados));
      return causas
        .map(normalizarAviso)
        .filter((a): a is AvisoMercadoLivre => a !== null)
        .filter(avisoRelevante);
    }

    // Reprovação de verdade — mesmo formato de erro do POST /items.
    return tratarErroMercadoLivre(error);
  }
};

// Envia uma imagem ao Mercado Livre (POST /pictures/items/upload, multipart). Retorna o id da
// imagem e uma URL segura hospedada no ML, que pode ser usada como "source" no array pictures.
// A API do Mercado Livre não localiza mensagens de erro. Verificado contra a API em 24/08/2026
// com o token de produção: /pictures/items/upload responde SEMPRE em espanhol, com ou sem
// Accept-Language (pt-BR, pt_BR e até en-US devolvem o mesmo texto em espanhol), e /items/validate
// responde sempre em inglês. Não existe header, query param ou site_id que mude isso — a
// documentação oficial também não descreve nenhum, e o site de docs bloqueia acesso automatizado.
// Por isso a tradução das mensagens conhecidas é feita aqui, preservando os números que o ML
// calcula (ex.: as dimensões pós-corte da imagem). Mensagem desconhecida volta no original, para
// nunca esconder do usuário o motivo real da recusa.
const TRADUCOES_ERRO_ML: { padrao: RegExp; traduzir: (m: RegExpMatchArray) => string }[] = [
  {
    // Aviso de um 200 ao reativar (visto em 02/10/2026): a pausa sai, mas o item segue pausado
    // com sub_status picture_download_pending até o ML terminar de baixar as fotos.
    padrao: /remains paused due to pending pictures/i,
    traduzir: () =>
      "A pausa foi removida, mas o anúncio continua pausado até o Mercado Livre terminar de processar as fotos. Ele é ativado sozinho quando elas ficarem prontas.",
  },
  {
    // Chave interna que o ML devolve em "message" quando o corpo não tem tudo o que a categoria
    // exige. Só cai aqui quando "cause" veio vazio — com causa, quem fala é ela, que é específica.
    padrao: /^body\.required_fields$/i,
    traduzir: () =>
      "O Mercado Livre recusou o anúncio por campos obrigatórios faltando, mas não informou quais. Verifique os atributos obrigatórios da categoria e se o anúncio tem ao menos uma imagem.",
  },
  {
    // item.attribute.missing_conditional_required (06/10/2026, Perfumes/Natura): o motivo
    // EMPTY_GTIN_REASON não basta para marca de catálogo — só o código real.
    padrao: /attributes \[GTIN\] are required/i,
    traduzir: () =>
      "Informe o código de barras (GTIN/EAN) em Dados do Produto. O Mercado Livre o exige para esta marca.",
  },
  {
    // item.title.minimum_length — o ML já manda em português, mas sem dizer que é o título.
    padrao: /^Inclua características importantes do produto/i,
    traduzir: () =>
      "Nome do anúncio muito curto. Inclua tipo, marca e modelo (ex.: \"Perfume Natura Ilía 100 ml\").",
  },
  {
    // Faturador, erro 10502 (30/11/2026): envio ainda pending/buffered.
    padrao: /shipment status is not ready_to_ship/i,
    traduzir: () => "A nota é liberada quando o envio ficar pronto para despacho no Mercado Livre.",
  },
  {
    // "...La imagen subida, procesados los bordes blancos, tiene un tamaño de 474px x 474px"
    padrao: /m[íi]nimo\s+500\s+p[íi]xeles[\s\S]*?(\d+)\s*px\s*x\s*(\d+)\s*px/i,
    traduzir: (m) =>
      `A imagem precisa ter no mínimo 500px em um dos lados. O Mercado Livre remove as bordas brancas antes de medir (deixando 10% de margem), e depois desse corte a sua ficou com ${m[1]}px x ${m[2]}px. Envie em 1200 x 1200 com o produto preenchendo o quadro — esse tamanho também habilita o zoom no anúncio.`,
  },
  {
    padrao: /m[íi]nimo\s+500\s+p[íi]xeles/i,
    traduzir: () =>
      "A imagem precisa ter no mínimo 500px em um dos lados, medidos depois que o Mercado Livre remove as bordas brancas. Envie em 1200 x 1200 com o produto preenchendo o quadro.",
  },
];

export const traduzirMensagemErroML = (mensagem: unknown): string | null => {
  if (typeof mensagem !== "string" || !mensagem.trim()) return null;

  for (const { padrao, traduzir } of TRADUCOES_ERRO_ML) {
    const encontrado = mensagem.match(padrao);
    if (encontrado) return traduzir(encontrado);
  }

  return null;
};

// ==================== AVISOS (WARNINGS) DO MERCADO LIVRE ====================
//
// Um PUT /items pode responder 200 OK e mesmo assim não ter aplicado tudo o que foi enviado. O caso
// documentado é a automação de preços: desde 18/03/2026, quando o anúncio tem automação ativa e a
// requisição manda "price" junto de outros campos, o ML responde 200, IGNORA o preço e devolve um
// warning avisando. Se "price" for o único campo da requisição a resposta é 400 — situação em que
// este código não cai, porque price e available_quantity sempre viajam juntos (ver editarAnuncio).
//
// Ignorar esses avisos faz o banco local divergir do ML em silêncio: gravaríamos um preço que o ML
// nunca aceitou, e o financeiro calcularia lucro em cima dele. Ver
// documentação/referencias-api-mercado-livre/regras-e-uso-da-api.md.
//
// O formato do array de warnings não é documentado de forma estável, então a leitura é tolerante:
// aceita string solta ou objeto com message/text/cause, tanto em "warnings" quanto em "warning".
// O que não for reconhecido vira JSON, para nunca engolir um aviso por não saber lê-lo.

export type AvisoMercadoLivre = { codigo: string | null; mensagem: string };

const normalizarAviso = (bruto: unknown): AvisoMercadoLivre | null => {
  if (typeof bruto === "string") {
    return bruto.trim() ? { codigo: null, mensagem: bruto.trim() } : null;
  }

  if (bruto && typeof bruto === "object") {
    const obj = bruto as Record<string, unknown>;
    const texto = [obj.message, obj.text, obj.cause, obj.description].find(
      (v): v is string => typeof v === "string" && v.trim() !== "",
    );
    const codigo = typeof obj.code === "string" ? obj.code : null;
    return { codigo, mensagem: texto ?? JSON.stringify(bruto) };
  }

  return null;
};

// Avisos que o ML devolve, a conta nunca vai deixar de receber, e que não pedem nada de quem está
// usando o sistema. Mostrá-los só ensina o usuário a ignorar toast — e aí ele ignora também o que
// importa (preço recusado, item não atualizado).
//
// "User has not mode me1": me1 é o Mercado Envios 1, em que o vendedor usa a própria conta de
// transportadora. A loja não tem essa modalidade habilitada e não pretende ter, então o ML
// repete o aviso a cada reativação de anúncio — o envio segue no modo que a conta tem, e não há
// decisão a tomar. Aparece ao despausar porque o ML só reavalia o envio quando o item volta a
// ficar ativo.
//
// "ME2 adoption is mandatory for the user": a conta já está no Mercado Envios 2 (o único modo que
// tem), então a "adoção obrigatória" é só o ML descrevendo o estado atual. Os dois vêm juntos na
// validação do cadastro (POST /items/validate, verificado nos logs do servidor em 06/10/2026).
const AVISOS_ML_IGNORADOS = [/user has not mode me1/i, /me2 adoption is mandatory/i];

const avisoRelevante = (aviso: AvisoMercadoLivre): boolean =>
  !AVISOS_ML_IGNORADOS.some((padrao) => padrao.test(`${aviso.codigo ?? ""} ${aviso.mensagem}`));

export const extrairAvisosMercadoLivre = (resposta: unknown): AvisoMercadoLivre[] => {
  if (!resposta || typeof resposta !== "object") return [];

  const obj = resposta as Record<string, unknown>;
  const brutos = [obj.warnings, obj.warning].flatMap((v) =>
    Array.isArray(v) ? v : v === undefined || v === null ? [] : [v],
  );

  return brutos
    .map(normalizarAviso)
    .filter((a): a is AvisoMercadoLivre => a !== null)
    .filter(avisoRelevante)
    // Mesma tabela dos erros: aviso de um 200 também chega à tela, e em inglês ninguém o entende.
    .map((a) => ({ ...a, mensagem: traduzirMensagemErroML(a.mensagem) ?? a.mensagem }));
};

// Qualquer aviso que mencione preço é tratado como "o preço não foi aplicado". A checagem é
// deliberadamente ampla: errar para o lado de desconfiar do preço enviado só custa uma mensagem a
// mais ao usuário, enquanto deixar passar grava no banco um valor que o ML recusou.
export const isAvisoDePrecoNaoAplicado = (aviso: AvisoMercadoLivre): boolean =>
  /price|precio|pre[çc]o/i.test(`${aviso.codigo ?? ""} ${aviso.mensagem}`);

// Limites do ML: até 10MB, JPG/JPEG/PNG, mínimo 500x500px.
export const enviarImagemMercadoLivre = async (
  accessToken: string,
  buffer: Buffer,
  nomeArquivo: string,
  tipoMime: string,
): Promise<{ id: string; url: string }> => {
  const formulario = new FormData();
  formulario.append("file", new Blob([new Uint8Array(buffer)], { type: tipoMime }), nomeArquivo);

  const resposta = await fetch(`${mercadoLivreApiUrl}/pictures/items/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formulario,
  });

  if (!resposta.ok) {
    // JSON, não texto puro: mantém o mesmo formato de `details` usado por tratarErroMercadoLivre,
    // que o frontend já sabe ler (data.details?.message) para mostrar o motivo real ao usuário.
    const detalhes = (await resposta.json().catch(() => undefined)) as { message?: string } | undefined;
    const traduzida = traduzirMensagemErroML(detalhes?.message);

    const erro: ErroMercadoLivre = {
      status: resposta.status,
      message: traduzida ?? "Erro ao enviar imagem ao Mercado Livre",
      // Sobrescreve a mensagem em espanhol do ML pela tradução: é este campo que o frontend mostra.
      details: traduzida && detalhes ? { ...detalhes, message: traduzida } : detalhes,
    };
    throw erro;
  }

  const dados = (await resposta.json()) as {
    id: string;
    variations?: { url?: string; secure_url?: string }[];
  };

  const variacao = dados.variations?.[0];
  const url = variacao?.secure_url || variacao?.url || "";

  return { id: dados.id, url };
};

// A árvore inteira de categorias do site MLB num arquivo só (JSON comprimido em gzip, ~1,5 MB,
// ~12 mil nós), usada pela busca por nome de categoria — ver utils/arvoreCategoriasML.ts.
// Substituiu a varredura nó a nó (/sites/MLB/categories + /categories/{id} por filho), que fazia
// uma requisição por nó e levava minutos na primeira busca depois de cada reinício do backend.
// O ML serve o gzip como application/json sem Content-Encoding, então a descompressão é manual.
// O Authorization vai junto porque o /sites/MLB/categories, documentado como público, já foi
// bloqueado pelo PolicyAgent do ML (403) sem ele.
export const buscarArvoreCompletaCategoriasMercadoLivre = async (
  accessToken: string,
): Promise<Record<string, NoArvoreCategoriaMercadoLivre>> => {
  try {
    const resposta = await axios.get<ArrayBuffer>(`${mercadoLivreApiUrl}/sites/MLB/categories/all`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      responseType: "arraybuffer",
      timeout: 60_000,
    });

    const bruto = Buffer.from(resposta.data);
    const ehGzip = bruto[0] === 0x1f && bruto[1] === 0x8b;
    return JSON.parse((ehGzip ? gunzipSync(bruto) : bruto).toString("utf8"));
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

type CategoriaMercadoLivre = {
  id: string;
  name: string;
  path_from_root?: { id: string; name: string }[];
  settings?: { catalog_domain?: string };
};

// Busca uma categoria do ML pelo id — usado pra exibir o nome e o caminho de uma categoria já
// vinculada (codigo_categoria_ml) ao abrir a tela de edição. path_from_root só entra no caminho
// da resposta quando a árvore em memória (caminhoCategoriaML) ainda não carregou.
export const buscarCategoriaMercadoLivrePorId = async (
  accessToken: string,
  idCategoriaMl: string,
): Promise<CategoriaMercadoLivre> => {
  try {
    return await comCacheML(accessToken, `/categories/${idCategoriaMl}`, HORA, async () => {
      const resposta = await axios.get<CategoriaMercadoLivre>(`${mercadoLivreApiUrl}/categories/${idCategoriaMl}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return resposta.data;
    });
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Busca os atributos aceitos por uma categoria do ML (obrigatoriedade, se permite variação e,
// para atributos do tipo "list", os valores possíveis) — usado para importar atributos reais do
// ML em vez de depender só do que foi digitado manualmente na categoria local.
export const buscarAtributosCategoriaMercadoLivre = async (
  accessToken: string,
  codigoCategoriaMl: string,
): Promise<AtributoCategoriaMercadoLivre[]> => {
  try {
    return await comCacheML(accessToken, `/categories/${codigoCategoriaMl}/attributes`, HORA, async () => {
      const resposta = await axios.get<AtributoCategoriaMercadoLivre[]>(
        `${mercadoLivreApiUrl}/categories/${codigoCategoriaMl}/attributes`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      return resposta.data;
    });
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// ==================== TABELA DE MEDIDAS (GUIA DE TAMANHOS) ====================
//
// Categoria de moda ("vertical": "apparel", com o atributo SIZE_GRID_ID na ficha) não publica sem
// apontar para uma tabela de medidas da conta: SIZE_GRID_ID no item e SIZE_GRID_ROW_ID na linha do
// tamanho. Sem eles o ML responde 400 missing.fashion_grid.grid_id.values / grid_row_id.values —
// verificado com POST /items/validate na conta em 09/09/2026. Ver seção 12 da referência do ML.

// Domínio de catálogo da categoria (ex.: "MLB-PANTS"), que é a chave da tabela de medidas — a
// grade não é por categoria, é por domínio, e o mesmo domínio serve várias categorias.
export const buscarDominioCategoriaMercadoLivre = async (
  accessToken: string,
  codigoCategoriaMl: string,
): Promise<string | null> =>
  (await buscarCategoriaMercadoLivrePorId(accessToken, codigoCategoriaMl)).settings?.catalog_domain ?? null;

// Grades de tamanho que a conta já tem para um domínio. Três detalhes que a API cobra e não
// perdoa, todos confirmados contra a conta real:
//   - domain_id vai SEM o prefixo do site ("PANTS", não "MLB-PANTS"); com prefixo o ML responde
//     400 chart_not_available_for_invalid_domain, porque concatena o site de novo;
//   - os filtros são obrigatórios e são exatamente os atributos com tag grid_filter da categoria
//     (em Calças: BRAND e GENDER). Faltando um, 400 filters_validation_error;
//   - lista vazia não é erro: significa que a conta ainda não criou grade para esse filtro.
export const buscarGradesMercadoLivre = async (
  accessToken: string,
  parametros: {
    dominio: string;
    siteId?: string;
    sellerId: number;
    filtros: { id: string; valor: string }[];
  },
): Promise<GradeMercadoLivre[]> => {
  const siteId = parametros.siteId ?? "MLB";
  const dominioSemPrefixo = parametros.dominio.replace(new RegExp(`^${siteId}-`), "");

  try {
    const resposta = await axios.post(
      `${mercadoLivreApiUrl}/catalog/charts/search`,
      {
        domain_id: dominioSemPrefixo,
        site_id: siteId,
        seller_id: parametros.sellerId,
        attributes: parametros.filtros.map((f) => ({ id: f.id, values: [{ name: f.valor }] })),
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    return (resposta.data?.charts ?? []) as GradeMercadoLivre[];
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Ficha técnica da tabela de medidas do domínio: diz quais colunas a grade tem (tamanho da
// etiqueta, contorno do quadril, comprimento...), quais são obrigatórias e quais valores o filtro
// aceita. É um POST porque a ficha depende do atributo com tag grid_template_required (em roupa, o
// gênero) — a mesma consulta com "Feminino" e "Masculino" pode devolver colunas diferentes.
//
// O corpo tem de usar "value_name"; com "values": [{ "name": ... }] o ML responde 200 com {} —
// silenciosamente vazio, sem erro. Verificado na conta em 09/09/2026.
export const buscarFichaGradeMercadoLivre = async (
  accessToken: string,
  dominio: string,
  atributosTemplate: { id: string; value_name: string }[],
): Promise<unknown> => {
  try {
    return await comCacheML(accessToken, `ficha-grade:${dominio}|${JSON.stringify(atributosTemplate)}`, HORA, async () => {
      const resposta = await axios.post(
        `${mercadoLivreApiUrl}/domains/${dominio}/technical_specs?section=grids`,
        { attributes: atributosTemplate },
        { headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" } },
      );

      return resposta.data;
    });
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Cria uma tabela de medidas na conta do vendedor. Não há edição de linha nem exclusão de tabela na
// API do ML: dá para acrescentar linha (POST /catalog/charts/{id}/rows) e nada mais. Por isso a
// tela avisa antes de gravar.
export const criarGradeMercadoLivre = async (
  accessToken: string,
  payload: Record<string, unknown>,
): Promise<GradeMercadoLivre> => {
  try {
    const resposta = await axios.post(`${mercadoLivreApiUrl}/catalog/charts`, payload, {
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    });

    return resposta.data as GradeMercadoLivre;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Exclui uma tabela de medidas. A API responde 200 na hora, mas a remoção é assíncrona: o ML
// primeiro confere se a tabela não está vinculada a algum anúncio — a resposta traz esse aviso, e
// a tabela some da busca ficando com chart_status "INACTIVE" (o GET direto continua devolvendo).
// Se depois de 24h ela ainda aparecer, é porque algum anúncio a usa. Verificado em 09/09/2026 —
// DELETE e PUT existem, embora a página "Gerenciar tabela de medidas" da doc só descreva criar.
export const excluirGradeMercadoLivre = async (
  accessToken: string,
  codigoGrade: string,
): Promise<{ message?: string }> => {
  try {
    const resposta = await axios.delete(`${mercadoLivreApiUrl}/catalog/charts/${codigoGrade}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return (resposta.data ?? {}) as { message?: string };
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Acrescenta uma linha (um tamanho) a uma tabela existente. O corpo é a linha crua —
// {"attributes": [...]}; {"rows": [...]} responde 400 (verificado em 16/09/2026).
export const acrescentarLinhaGradeMercadoLivre = async (
  accessToken: string,
  codigoGrade: string,
  linha: Record<string, unknown>,
): Promise<unknown> => {
  try {
    const resposta = await axios.post(`${mercadoLivreApiUrl}/catalog/charts/${codigoGrade}/rows`, linha, {
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    });
    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Uma grade específica, com todas as linhas. Usada na publicação para validar a linha escolhida e
// para descobrir sozinho qual linha corresponde ao tamanho do produto.
export const buscarGradeMercadoLivrePorId = async (
  accessToken: string,
  codigoGrade: string,
): Promise<GradeMercadoLivre> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/catalog/charts/${codigoGrade}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return resposta.data as GradeMercadoLivre;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Busca a descrição (texto puro) de um anúncio. Endpoint separado: GET /items/{id}/description.
// Retorna "" quando o anúncio não tem descrição (ML responde 404 nesse caso).
export const buscarDescricaoMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
): Promise<string> => {
  try {
    const resposta = await axios.get<{ plain_text?: string; text?: string }>(
      `${mercadoLivreApiUrl}/items/${codigoAnuncio}/description`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return resposta.data?.plain_text || resposta.data?.text || "";
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return "";
    return tratarErroMercadoLivre(error);
  }
};

// Atualiza a descrição de um anúncio. Endpoint separado: PUT /items/{id}/description.
export const atualizarDescricaoMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
  textoSimples: string,
) => {
  try {
    const resposta = await axios.put(
      `${mercadoLivreApiUrl}/items/${codigoAnuncio}/description`,
      { plain_text: textoSimples },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Busca detalhes de múltiplos anúncios de uma vez (limite de 20 por chamada na API do ML).
// Dados do app no ML, para conferir a URL de notificações cadastrada no painel (#49). Exige o token
// de uma conta autorizada no app: sem ele a API recusa.
export const buscarAplicacaoMercadoLivre = async (
  accessToken: string,
  idAplicacao: string,
): Promise<{ notifications_callback_url?: string | null; notifications_topics?: string[] | null }> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/applications/${idAplicacao}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

const LIMITE_MULTIGET = 20;

const CAMPOS_ANUNCIO_ML = [
  "id", "title", "price", "available_quantity", "sold_quantity", "status",
  "sub_status", "listing_type_id", "permalink", "thumbnail", "category_id", "variations",
  "family_id", "family_name", "user_product_id", "catalog_product_id", "attributes", "pictures",
];

export const buscarAnunciosEmLoteMercadoLivre = async (
  accessToken: string,
  codigos: string[],
): Promise<AnuncioML[]> => {
  if (codigos.length === 0) return [];

  // O multiget aceita no máximo 20 ids por chamada. Quem chama nem sempre sabe quantos são (uma
  // família de moda passa fácil de 20 variações), então o lote é quebrado aqui (#56).
  if (codigos.length > LIMITE_MULTIGET) {
    const lotes: string[][] = [];
    for (let i = 0; i < codigos.length; i += LIMITE_MULTIGET) lotes.push(codigos.slice(i, i + LIMITE_MULTIGET));
    const resultados = await Promise.all(lotes.map((lote) => buscarAnunciosEmLoteMercadoLivre(accessToken, lote)));
    return resultados.flat();
  }

  try {
    // /items/bulk substitui /items?ids=, descontinuado pelo ML em 25/10/2026 (desde então responde
    // 403 ResourceDeprecated em parte das chamadas). Nele os campos levam o prefixo "body.".
    //
    // Sem "attributes" o multiget devolve um conjunto reduzido de campos e NÃO traz "variations",
    // fazendo anúncios com variação serem tratados como item único. include_attributes=all garante
    // os nomes dos atributos das variações (attribute_combinations).
    //
    // family_id/family_name/user_product_id identificam anúncios que são variações (tamanho/cor)
    // do MESMO produto publicadas como MLBs separados — o ML não usa "variations" nesse caso, só
    // agrupa pelo family_id. "attributes" traz SIZE/COLOR de cada membro para nomear a variação.
    const resposta = await axios.get(`${mercadoLivreApiUrl}/items/bulk`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: {
        ids: codigos.join(","),
        attributes: ["id", "status_code", ...CAMPOS_ANUNCIO_ML.map((c) => `body.${c}`)].join(","),
        include_attributes: "all",
      },
    });

    const resultados: { status_code: number; body: AnuncioML }[] = resposta.data;
    return resultados.filter((r) => r.status_code === 200).map((r) => r.body);
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Preço que o vendedor definiu (standard), sem promoção — é o que o PUT /items grava. Vem de
// /items/{id}/prices porque o ML vai retirar "price" do /items (os dois batiam nos 93 anúncios da
// conta em 29/11/2026; o /sale_price traz o preço já com a promoção, que não é o gravado).
export const buscarPrecoPadraoMercadoLivre = async (accessToken: string, anuncio: AnuncioML): Promise<number> => {
  try {
    const resposta = await axios.get<{ prices?: { type: string; amount: number; conditions?: { context_restrictions?: string[] } }[] }>(
      `${mercadoLivreApiUrl}/items/${anuncio.id}/prices`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    const padrao = (resposta.data.prices ?? []).filter((p) => p.type === "standard");
    const geral = padrao.find((p) => !p.conditions?.context_restrictions?.length)
      ?? padrao.find((p) => p.conditions?.context_restrictions?.includes("channel_marketplace"));
    const preco = geral?.amount ?? anuncio.price;
    if (preco == null) throw { status: 502, message: `O Mercado Livre não informou o preço do anúncio ${anuncio.id}` };
    return preco;
  } catch (error) {
    // Enquanto o /items ainda trouxer o preço, uma falha aqui não derruba a sincronização.
    if (anuncio.price != null) return anuncio.price;
    return tratarErroMercadoLivre(error);
  }
};

export type AnuncioML = {
  id: string;
  title: string;
  price?: number | null;
  available_quantity: number;
  // Quantidade já vendida no ML. Uma vez > 0, o ML passa a rejeitar alteração de título
  // (title), condition e buying_mode via PUT /items/{id} — ver anuncioPossuiVenda em services/anuncios.ts.
  sold_quantity?: number;
  status: string;
  // Detalhamento do status. Um item excluído pelo vendedor continua sendo devolvido pelo GET como
  // status "closed" com "deleted" aqui dentro — é a única forma de distinguir um anúncio apenas
  // encerrado de um que já foi apagado no ML (ver removerAnuncioExcluidoNoML em services/anuncios.ts).
  sub_status?: string[];
  listing_type_id: string;
  permalink: string;
  thumbnail: string;
  variations: { id: number; attribute_combinations: { name: string; value_name: string }[]; price?: number | null; available_quantity: number; sold_quantity?: number; attribute_combinations_as_string?: string }[];
  category_id: string;
  description?: { plain_text?: string };
  // Agrupamento de variações publicadas como MLBs separados (ver buscarAnunciosEmLoteMercadoLivre).
  family_id?: number | string | null;
  family_name?: string | null;
  user_product_id?: string | null;
  // Produto de catálogo do ML; membros de uma mesma família que o compartilham (sem SIZE/COLOR
  // distintos) são duplicações/republicações do mesmo produto, não variações.
  catalog_product_id?: string | null;
  // Atributos do anúncio (SIZE, COLOR, MAIN_COLOR, ...) usados para nomear cada variação.
  attributes?: { id: string; name?: string; value_name: string | null }[];
  // Galeria completa do anúncio (não só a capa). secure_url é a URL HTTPS em tamanho cheio.
  pictures?: { id?: string; url?: string; secure_url?: string }[];
};

// ======================= PROMOÇÕES (#51) =======================
//
// Tudo passa por /seller-promotions com app_version=v2 — sem ele o recurso responde no formato
// antigo, por tipo de promoção. Regras e formatos na seção 16 da referência do ML.

const PARAMETRO_VERSAO_PROMOCOES = { app_version: "v2" };

// Todas as promoções de um item: as que ele já está (started/pending) e os convites (candidate).
// Item sem promoção nenhuma responde 404 em algumas contas, em vez de lista vazia.
export const buscarPromocoesItemMercadoLivre = async (
  accessToken: string,
  codigoItem: string,
): Promise<PromocaoItemMercadoLivre[]> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/seller-promotions/items/${codigoItem}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: PARAMETRO_VERSAO_PROMOCOES,
    });
    const dados = resposta.data as PromocaoItemMercadoLivre[] | { results?: PromocaoItemMercadoLivre[] };
    return Array.isArray(dados) ? dados : dados?.results ?? [];
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return [];
    return tratarErroMercadoLivre(error);
  }
};

// Campanhas disponíveis para a conta (convites do ML e campanhas criadas pelo vendedor).
export const buscarCampanhasMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
): Promise<CampanhaMercadoLivre[]> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/seller-promotions/users/${idUsuario}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: PARAMETRO_VERSAO_PROMOCOES,
    });
    const dados = resposta.data as CampanhaMercadoLivre[] | { results?: CampanhaMercadoLivre[] };
    return Array.isArray(dados) ? dados : dados?.results ?? [];
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return [];
    return tratarErroMercadoLivre(error);
  }
};

// Itens de uma campanha. Lê só a primeira página (até 50): a tela mostra a campanha, não um
// catálogo — e o que o sistema precisa por item vem de buscarPromocoesItemMercadoLivre.
export const buscarItensCampanhaMercadoLivre = async (
  accessToken: string,
  codigoCampanha: string,
  tipo: string,
): Promise<ItemCampanhaMercadoLivre[]> => {
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/seller-promotions/promotions/${codigoCampanha}/items`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { ...PARAMETRO_VERSAO_PROMOCOES, promotion_type: tipo, limit: 50 },
    });
    const dados = resposta.data as ItemCampanhaMercadoLivre[] | { results?: ItemCampanhaMercadoLivre[] };
    return Array.isArray(dados) ? dados : dados?.results ?? [];
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return [];
    return tratarErroMercadoLivre(error);
  }
};

// Um item específico dentro de uma campanha, percorrendo as páginas (50 por vez) até achá-lo. Usado
// na adesão à oferta relâmpago, cuja faixa de unidades a reservar só vem na listagem da campanha.
// Para em 20 páginas: campanha com mais de mil convidados não é o caso de uma loja deste porte.
export const buscarItemNaCampanhaMercadoLivre = async (
  accessToken: string,
  codigoCampanha: string,
  tipo: string,
  codigoItem: string,
): Promise<ItemCampanhaMercadoLivre | null> => {
  const limite = 50;
  try {
    for (let pagina = 0; pagina < 20; pagina++) {
      const resposta = await axios.get(`${mercadoLivreApiUrl}/seller-promotions/promotions/${codigoCampanha}/items`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { ...PARAMETRO_VERSAO_PROMOCOES, promotion_type: tipo, limit: limite, offset: pagina * limite },
      });
      const dados = resposta.data as ItemCampanhaMercadoLivre[] | { results?: ItemCampanhaMercadoLivre[] };
      const itens = Array.isArray(dados) ? dados : dados?.results ?? [];
      const achado = itens.find((i) => i.id === codigoItem);
      if (achado) return achado;
      if (itens.length < limite) return null;
    }
    return null;
  } catch (error) {
    if ((error as AxiosError).response?.status === 404) return null;
    return tratarErroMercadoLivre(error);
  }
};

// Põe o item numa promoção: desconto próprio (PRICE_DISCOUNT, com deal_price e período) ou adesão a
// campanha (promotion_id + deal_price, ou offer_id nas campanhas de oferta pronta; oferta relâmpago
// leva também stock, as unidades reservadas). O corpo é
// montado por quem chama — cada tipo exige campos diferentes.
export const aplicarPromocaoItemMercadoLivre = async (
  accessToken: string,
  codigoItem: string,
  corpo: Record<string, unknown>,
): Promise<unknown> => {
  try {
    const resposta = await axios.post(`${mercadoLivreApiUrl}/seller-promotions/items/${codigoItem}`, corpo, {
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      params: PARAMETRO_VERSAO_PROMOCOES,
    });
    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Tira o item da promoção. No desconto próprio basta o tipo; em campanha vai também o id dela
// (e o offer_id quando a adesão foi por oferta).
export const removerPromocaoItemMercadoLivre = async (
  accessToken: string,
  codigoItem: string,
  parametros: { promotion_type: string; promotion_id?: string; offer_id?: string },
): Promise<unknown> => {
  try {
    const resposta = await axios.delete(`${mercadoLivreApiUrl}/seller-promotions/items/${codigoItem}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { ...PARAMETRO_VERSAO_PROMOCOES, ...parametros },
    });
    return resposta.data;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

// Recurso de uma notificação de promoção (public_offers, public_candidates): o "resource" aponta
// para a oferta ou o convite, não para o item, então é preciso buscá-lo para saber qual item mudou.
// O path vem pronto do ML e pode estar em dois formatos (com ou sem "/marketplace") — é usado como
// veio, só restrito a /seller-promotions para o token não ir a outro recurso.
export const buscarRecursoPromocaoMercadoLivre = async (
  accessToken: string,
  recurso: string,
): Promise<Record<string, unknown>> => {
  if (!/^\/(marketplace\/)?seller-promotions\//.test(recurso)) {
    throw { status: 400, message: `Recurso de promoção inesperado: ${recurso}` };
  }
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}${recurso}`, {
      headers: { Authorization: `Bearer ${accessToken}`, version: "v2" },
      params: PARAMETRO_VERSAO_PROMOCOES,
    });
    return (resposta.data ?? {}) as Record<string, unknown>;
  } catch (error) {
    return tratarErroMercadoLivre(error);
  }
};

import axios, { AxiosError } from "axios";
import { db } from "./banco.js";

const mercadoLivreApiUrl = "https://api.mercadolibre.com";
const mercadoLivreAuthUrl = "https://auth.mercadolivre.com.br/authorization";

type TokensMercadoLivre = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  user_id: number;
  refresh_token: string;
};

type ConfiguracaoMercadoLivre = {
  id_token_mercado_livre: number;
  id_usuario_token_mercado_livre: number | null;
  access_key_token_mercado_livre: string | null;
  refresh_key_token_mercado_livre: string | null;
  tipo_token_mercado_livre: string | null;
  escopo_token_mercado_livre: string | null;
  data_expiracao_token_mercado_livre: Date | string | null;
  status_token_mercado_livre: "desconectado" | "conectado" | "erro";
};

type ErroMercadoLivre = {
  status: number;
  message: string;
  details?: unknown;
};

type DadosTokenMercadoLivre = {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
};

// Centraliza as credenciais do OAuth para evitar repetir acesso ao .env em cada chamada.
const obterConfiguracaoToken = (): DadosTokenMercadoLivre => {
  const clientId = process.env.ML_CLIENT_ID;
  const clientSecret = process.env.ML_CLIENT_SECRET;
  const redirectUri = process.env.ML_REDIRECT_URI;

  if (!clientId || !clientSecret) {
    throw new Error("Configure ML_CLIENT_ID e ML_CLIENT_SECRET no .env");
  }

  return { clientId, clientSecret, redirectUri };
};

// Converte erros do Axios em um erro padronizado para os controllers responderem corretamente.
const tratarErroMercadoLivre = (error: unknown): never => {
  const axiosError = error as AxiosError;

  if (axiosError.response) {
    const erro: ErroMercadoLivre = {
      status: axiosError.response.status,
      message: "Erro na API do Mercado Livre",
      details: axiosError.response.data,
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
      tokens.access_token,
      tokens.refresh_token,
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

  return linhas[0] || null;
};

export const gerarUrlAutorizacaoMercadoLivre = (state?: string) => {
  // Gera o link de login do vendedor; o Mercado Livre devolve o code no redirect_uri.
  const { clientId, redirectUri } = obterConfiguracaoToken();

  if (!redirectUri) {
    throw new Error("Configure ML_REDIRECT_URI no .env");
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

export const trocarCodigoPorTokenMercadoLivre = async (
  codigoAutorizacao: string,
) => {
  // Troca o code temporário por access_token e refresh_token após o vendedor autorizar.
  const { clientId, clientSecret, redirectUri } = obterConfiguracaoToken();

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

export const renovarTokenMercadoLivre = async (refreshToken: string) => {
  // Renova o access_token usando refresh_token, que deve ser salvo de novo após cada uso.
  const { clientId, clientSecret } = obterConfiguracaoToken();

  const corpo = criarCorpoFormulario({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });

  const tokens = await requisitarTokenMercadoLivre(corpo);
  return salvarTokensMercadoLivre(tokens);
};

export const obterTokenAcessoMercadoLivre = async (refreshToken?: string) => {
  // Usa access_token válido do banco; se expirou, renova e salva novo refresh_token.
  const configuracao = await buscarConfiguracaoMercadoLivre();

  if (
    configuracao?.access_key_token_mercado_livre &&
    !refreshToken &&
    tokenEstaValido(configuracao.data_expiracao_token_mercado_livre)
  ) {
    return configuracao.access_key_token_mercado_livre;
  }

  const refreshTokenAtual =
    refreshToken ||
    configuracao?.refresh_key_token_mercado_livre ||
    process.env.ML_REFRESH_TOKEN;

  if (!refreshTokenAtual) {
    throw new Error(
      "Conecte o Mercado Livre pelo OAuth ou configure ML_REFRESH_TOKEN no .env",
    );
  }

  const tokens = await renovarTokenMercadoLivre(refreshTokenAtual);
  return tokens.access_token;
};

export const buscarUsuarioMercadoLivre = async (accessToken: string) => {
  // Busca o usuário autenticado para descobrir o seller id quando a rota não o recebe.
  try {
    const resposta = await axios.get(`${mercadoLivreApiUrl}/users/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return resposta.data;
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

export const listarAnunciosMercadoLivre = async (
  accessToken: string,
  idUsuario: string | number,
) => {
  // Lista anúncios ativos do vendedor; por enquanto limita a primeira página para manter a chamada simples.
  try {
    const resposta = await axios.get(
      `${mercadoLivreApiUrl}/users/${idUsuario}/items/search`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          status: "active",
          limit: 50,
        },
      },
    );

    return resposta.data;
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

export const buscarAnuncioMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
) => {
  // Busca os dados completos de um anúncio pelo código MLB retornado pelo Mercado Livre.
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

export const publicarAnuncioMercadoLivre = async (
  accessToken: string,
  dadosAnuncio: unknown,
) => {
  // Publica um novo anúncio usando o payload já montado pelo controller ou pela camada futura de domínio.
  try {
    const resposta = await axios.post(
      `${mercadoLivreApiUrl}/items`,
      dadosAnuncio,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    return resposta.data;
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

export const atualizarAnuncioMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
  dadosAnuncio: unknown,
) => {
  // Atualiza campos aceitos pelo Mercado Livre sem recriar o anúncio.
  try {
    const resposta = await axios.put(
      `${mercadoLivreApiUrl}/items/${codigoAnuncio}`,
      dadosAnuncio,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    return resposta.data;
  } catch (error) {
    tratarErroMercadoLivre(error);
  }
};

export const atualizarStatusAnuncioMercadoLivre = async (
  accessToken: string,
  codigoAnuncio: string,
  statusAnuncio: "active" | "paused" | "closed",
) => {
  // Reaproveita a atualização geral porque status também é alterado via PUT /items/{id}.
  return atualizarAnuncioMercadoLivre(accessToken, codigoAnuncio, {
    status: statusAnuncio,
  });
};

import argon2 from "argon2";
import jwt from "jsonwebtoken";
import {
  DadosAlteracaoSenha,
  DadosLogin,
  PayloadAutenticacao,
  UsuarioAutenticado,
} from "../models/autenticacao.js";
import { buscarConfiguracaoSistema, garantirConfiguracaoSistema } from "./configuracao.js";

const tempoExpiracaoToken = process.env.JWT_EXPIRES_IN || "8h";

export const obterJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("Configure JWT_SECRET no .env");
  }

  return secret;
};

const removerDadosSensiveis = async (): Promise<UsuarioAutenticado> => {
  const { configuracao } = await garantirConfiguracaoSistema();

  return {
    id: String(configuracao.id_configuracao_sistema),
    nome: "Administrador",
    email: null,
    perfil: "admin",
  };
};

const gerarToken = (usuario: UsuarioAutenticado) => {
  const payload: PayloadAutenticacao = {
    sub: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
  };

  return jwt.sign(payload, obterJwtSecret(), {
    expiresIn: tempoExpiracaoToken as jwt.SignOptions["expiresIn"],
    algorithm: "HS256",
  });
};

export const autenticarUsuario = async ({ senha }: DadosLogin) => {
  if (!senha) {
    throw { status: 400, message: "Informe a senha" };
  }

  const { configuracao, codigoRecuperacaoInicial, criadaAgora } =
    await garantirConfiguracaoSistema();
  const senhaValida = await argon2.verify(
    configuracao.admin_senha_configuracao_sistema,
    senha,
  );

  if (!senhaValida) {
    throw { status: 401, message: "Credenciais invalidas" };
  }

  const usuarioAutenticado = await removerDadosSensiveis();
  const token = gerarToken(usuarioAutenticado);

  return {
    usuario: usuarioAutenticado,
    token,
    tipo: "Bearer",
    expiraEm: tempoExpiracaoToken,
    primeiroAcesso: criadaAgora,
    codigoRecuperacao: codigoRecuperacaoInicial,
  };
};

export const validarTokenAutenticacao = async (token?: string) => {
  if (!token) {
    throw { status: 401, message: "Token nao informado" };
  }

  const tokenLimpo = token.startsWith("token=")
    ? token.replace("token=", "")
    : token;
  const payload = jwt.verify(tokenLimpo, obterJwtSecret()) as jwt.JwtPayload;

  return {
    id: payload.sub,
    nome: payload.nome,
    email: payload.email,
    perfil: payload.perfil,
  };
};

// O sistema tem um administrador só, então o código é conferido contra a configuração única. Quem
// recupera a senha não tem sessão, e o id que vinha do sessionStorage só existia depois de um login.
export const verificaCodigo = async (codigoRecuperacao: string) => {
  const configuracao = await buscarConfiguracaoSistema();
  const hash = configuracao.codigo_recuperacao_configuracao_sistema;

  if (!hash || !codigoRecuperacao || !(await argon2.verify(hash, codigoRecuperacao))) {
    return { status: 400, corpo: { error: "Código de recuperação inválido." } };
  }

  return { status: 200, corpo: { message: "Código verificado." } };
};

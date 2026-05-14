import argon2 from "argon2";
import { jwtVerify, SignJWT } from "jose";
import {
  DadosAlteracaoSenha,
  DadosLogin,
  DadosRecuperacaoSenha,
  PayloadAutenticacao,
  UsuarioAutenticado,
} from "../models/autenticacao.js";
import {
  alterarSenhaAdmin,
  garantirConfiguracaoSistema,
  recuperarSenhaAdmin,
} from "./configuracao.js";

const tempoExpiracaoToken = process.env.JWT_EXPIRES_IN || "8h";

const obterJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("Configure JWT_SECRET no .env");
  }

  return new TextEncoder().encode(secret);
};

const validarNovaSenha = (novaSenha?: string) => {
  if (!novaSenha || novaSenha.length < 8) {
    throw { status: 400, message: "Nova senha deve ter pelo menos 8 caracteres" };
  }

  return novaSenha;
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

const gerarToken = async (usuario: UsuarioAutenticado) => {
  const payload: PayloadAutenticacao = {
    sub: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
  };

  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(tempoExpiracaoToken)
    .sign(obterJwtSecret());
};

export const autenticarUsuario = async ({ usuario, email, senha }: DadosLogin) => {
  if (!senha) {
    throw { status: 400, message: "Informe a senha" };
  }

  const {
    configuracao,
    codigoRecuperacaoInicial,
    criadaAgora,
  } = await garantirConfiguracaoSistema();
  const identificador = usuario || email;
  const loginValido = !identificador || identificador === "admin";
  const senhaValida = await argon2.verify(
    configuracao.admin_senha_configuracao_sistema,
    senha,
  );

  if (!loginValido || !senhaValida) {
    throw { status: 401, message: "Credenciais invalidas" };
  }

  const usuarioAutenticado = await removerDadosSensiveis();
  const token = await gerarToken(usuarioAutenticado);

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

  const tokenLimpo = token.replace("Bearer ", "");
  const { payload } = await jwtVerify(tokenLimpo, obterJwtSecret());

  return {
    id: payload.sub,
    nome: payload.nome,
    email: payload.email,
    perfil: payload.perfil,
  };
};

export const alterarSenha = async ({ senhaAtual, novaSenha }: DadosAlteracaoSenha) => {
  if (!senhaAtual) {
    throw { status: 400, message: "Informe a senha atual" };
  }

  const novaSenhaValidada = validarNovaSenha(novaSenha);

  return alterarSenhaAdmin(senhaAtual, novaSenhaValidada);
};

export const recuperarSenha = async ({
  codigoRecuperacao,
  novaSenha,
}: DadosRecuperacaoSenha) => {
  if (!codigoRecuperacao) {
    throw { status: 400, message: "Informe o codigo de recuperacao" };
  }

  const novaSenhaValidada = validarNovaSenha(novaSenha);

  return recuperarSenhaAdmin(codigoRecuperacao, novaSenhaValidada);
};

export const logoutUsuario = async () => {
  return {
    message: "Logout realizado com sucesso",
  };
};

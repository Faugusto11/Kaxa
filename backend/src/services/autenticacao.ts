import argon2 from "argon2";
import { jwtVerify, SignJWT } from "jose";

type DadosLogin = {
  usuario?: string;
  email?: string;
  senha?: string;
};

type UsuarioAutenticado = {
  id: string;
  nome: string;
  email: string;
  perfil: string;
};

type PayloadAutenticacao = {
  sub: string;
  nome: string;
  email: string;
  perfil: string;
};

const tempoExpiracaoToken = process.env.JWT_EXPIRES_IN || "8h";

const obterJwtSecret = () => {
  const secret = process.env.JWT_SECRET || process.env.ADMIN_USER_PASSWORD;

  if (!secret) {
    throw new Error("Configure JWT_SECRET ou ADMIN_USER_PASSWORD no .env");
  }

  return new TextEncoder().encode(secret);
};

const obterUsuarioAdmin = () => {
  const senha = process.env.ADMIN_USER_PASSWORD;

  if (!senha) {
    throw new Error("Configure ADMIN_USER_PASSWORD no .env");
  }

  return {
    id: process.env.ADMIN_USER_ID || "1",
    nome: process.env.ADMIN_USER_NAME || "Administrador",
    email: process.env.ADMIN_USER_EMAIL || "admin@kanzas.local",
    usuario: process.env.ADMIN_USER_LOGIN || "admin",
    senha,
    perfil: "admin",
  };
};

const senhaEstaEmHashArgon2 = (senha: string) => {
  return senha.startsWith("$argon2id$") || senha.startsWith("$argon2i$") || senha.startsWith("$argon2d$");
};

const verificarSenha = async (senhaRecebida: string, senhaSalva: string) => {
  if (senhaEstaEmHashArgon2(senhaSalva)) {
    return argon2.verify(senhaSalva, senhaRecebida);
  }

  return senhaRecebida === senhaSalva;
};

const removerDadosSensiveis = (
  usuario: ReturnType<typeof obterUsuarioAdmin>,
): UsuarioAutenticado => ({
  id: usuario.id,
  nome: usuario.nome,
  email: usuario.email,
  perfil: usuario.perfil,
});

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
  if ((!usuario && !email) || !senha) {
    throw { status: 400, message: "Informe usuario/email e senha" };
  }

  const admin = obterUsuarioAdmin();
  const identificador = usuario || email;
  const loginValido = identificador === admin.usuario || identificador === admin.email;
  const senhaValida = await verificarSenha(senha, admin.senha);

  if (!loginValido || !senhaValida) {
    throw { status: 401, message: "Credenciais invalidas" };
  }

  const usuarioAutenticado = removerDadosSensiveis(admin);
  const token = await gerarToken(usuarioAutenticado);

  return {
    usuario: usuarioAutenticado,
    token,
    tipo: "Bearer",
    expiraEm: tempoExpiracaoToken,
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

export const recuperarSenha = async (email?: string) => {
  const admin = obterUsuarioAdmin();

  if (!email) {
    throw { status: 400, message: "Informe o email cadastrado" };
  }

  if (email !== admin.email) {
    throw { status: 404, message: "Email nao encontrado" };
  }

  return {
    message: "Solicitacao de recuperacao de senha recebida",
    email: admin.email,
  };
};

export const logoutUsuario = async () => {
  return { message: "Logout realizado com sucesso" };
};

import { Request, Response } from "express";
import {
  autenticarUsuario,
  verificaCodigo,
  validarTokenAutenticacao,
} from "../services/autenticacao.js";
import { ErroController } from "../models/utils.js";
import { recuperarSenhaAdmin } from "../services/configuracao.js";
import {
  verificarRateLimit,
  registrarFalha,
  registrarSucesso,
} from "../utils/loginRateLimit.js";

// IP de origem, considerando o proxy na frente do backend (que repassa o endereço real em
// x-forwarded-for). Usado pelo rate limit de login e de recuperação de senha.
const obterIp = (req: Request) =>
  (req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ?? req.ip ?? "unknown";

const responderErro = (res: Response, error: unknown) => {
  const erro = error as ErroController;

  console.error(error);

  return res.status(erro.status || 500).json({
    error: erro.message || "Erro interno",
    details: erro.details,
  });
};

export const verificaCodigoRecuperacao = async (req: Request, res: Response) => {
  try {
    const { codigoRecuperacao, id } = req.body
    console.log(id)
    const {status, message} = await verificaCodigo(codigoRecuperacao, id);

    return res.status(status).json(message);
  } catch (error) {
    return responderErro(res, error);
  }
};

// Última etapa da recuperação de senha. A rota é pública por natureza (quem perdeu a senha não
// tem sessão), então o código de recuperação precisa vir junto e ser conferido AQUI: validar só na
// etapa anterior deixava a troca de senha aberta a qualquer requisição sem credencial nenhuma.
// A confirmação da senha também é revalidada no servidor, e não apenas no formulário.
export const alterarSenhaUsuario = async (req: Request, res: Response) => {
  const ip = obterIp(req);

  try {
    verificarRateLimit(ip);

    const { codigoRecuperacao, senha, confirmacaoSenha } = req.body as {
      codigoRecuperacao?: string;
      senha?: string;
      confirmacaoSenha?: string;
    };

    if (!codigoRecuperacao?.trim()) {
      return res.status(400).json({ error: "Informe o código de recuperação" });
    }

    if (!senha || !confirmacaoSenha) {
      return res.status(400).json({ error: "Informe a nova senha e a confirmação" });
    }

    if (senha !== confirmacaoSenha) {
      return res.status(400).json({ error: "A confirmação da senha não confere" });
    }

    if (senha.length < 6) {
      return res.status(400).json({ error: "A nova senha deve ter pelo menos 6 caracteres" });
    }

    const resultado = await recuperarSenhaAdmin(codigoRecuperacao.trim(), senha);

    registrarSucesso(ip);

    return res.status(200).json(resultado);
  } catch (error) {
    const erro = error as ErroController;

    // Código de recuperação errado conta como tentativa falha, para o mesmo lockout progressivo
    // do login barrar quem estiver testando códigos.
    if (erro.status === 401) {
      registrarFalha(ip);
    }

    return responderErro(res, error);
  }
};

export const validarSessaoUsuario = async (req: Request, res: Response) => {
  try {
    const usuario = await validarTokenAutenticacao(req.cookies.token);

    return res.status(200).json({ message: "Token válido", usuario });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const loginUsuario = async (req: Request, res: Response) => {
  const ip = obterIp(req);

  try {
    verificarRateLimit(ip);

    const autenticacao = await autenticarUsuario(req.body);

    // seta os cookies
    res.cookie("token", autenticacao.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 8, // 8 horas
    });

    // res.cookie("id", autenticacao.usuario.id, {
    //   httpOnly: true,
    //   secure: process.env.NODE_ENV === "production",
    //   sameSite: "lax",
    //   maxAge: 1000 * 60 * 60 * 8, // 8 horas
    // });

    registrarSucesso(ip);

    return res.status(200).json({
      success: true,
      message: "Autenticacao realizada com sucesso",
      ...autenticacao,
    })
  } catch (error) {
    const erro = error as ErroController;
    if (erro.status === 401) {
      registrarFalha(ip);
    }
    return responderErro(res, error);
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    let message = "Logout realizado com sucesso"
    let status = 200
    return res.status(status).json(message);
  } catch (error) {
    return responderErro(res, error);
  }
};

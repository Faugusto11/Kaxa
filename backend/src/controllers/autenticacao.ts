import { Request, Response } from "express";
import {
  alterarSenha,
  autenticarUsuario,
  verificaCodigo,
  validarTokenAutenticacao,
} from "../services/autenticacao.js";
import { ErroController } from "../models/utils.js";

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
    const {status, message} = await verificaCodigo(codigoRecuperacao, id);

    return res.status(status).json(message);
  } catch (error) {
    return responderErro(res, error);
  }
};

export const alterarSenhaUsuario = async (req: Request, res: Response) => {
  try {
    const resultado = await alterarSenha(req.body);

    return res.json(resultado);
  } catch (error) {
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
  try {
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

    return res.status(200).json({
      success: true,
      message: "Autenticacao realizada com sucesso",
      ...autenticacao,
    })
  } catch (error) {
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

import { Request, Response } from "express";
import {
  alterarSenha,
  autenticarUsuario,
  logoutUsuario,
  recuperarSenha,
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

export const recuperarSenhaUsuario = async (req: Request, res: Response) => {
  try {
    const resultado = await recuperarSenha(req.body);

    return res.json(resultado);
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

export const loginUsuario = async (req: Request, res: Response) => {
  try {
    const autenticacao = await autenticarUsuario(req.body);

    return res.json({
      message: "Autenticacao realizada com sucesso",
      ...autenticacao,
    });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const validarSessaoUsuario = async (req: Request, res: Response) => {
  try {
    const usuario = await validarTokenAutenticacao(req.headers.authorization);

    return res.json({ usuario });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const resultado = await logoutUsuario();

    return res.json(resultado);
  } catch (error) {
    return responderErro(res, error);
  }
};

import { NextFunction, Request, Response } from "express";
import { ErroController } from "../models/utils.js";
import { validarTokenAutenticacao } from "../services/autenticacao.js";

export const exigirAutenticacao = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    await validarTokenAutenticacao(req.headers.authorization);
    next();
  } catch (error) {
    const erro = error as ErroController;

    return res.status(erro.status || 401).json({
      error: erro.message || "Token invalido",
      details: erro.details,
    });
  }
};

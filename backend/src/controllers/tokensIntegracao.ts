import { Request, Response } from "express";
import {
  criarTokenIntegracao,
  excluirTokenIntegracao,
  listarTokensIntegracao,
  revogarTokenIntegracao,
  listarUsoTokenIntegracao,
} from "../services/tokensIntegracao.js";
import { obterTokenIntegracao } from "../middlewares/tokenIntegracao.js";
import { DadosCriacaoTokenIntegracao } from "../models/tokensIntegracao.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
  const erro = error as ErroController;

  if (!erro.status || erro.status >= 500) console.error(error);

  return res.status(erro.status || 500).json({
    error: erro.message || "Erro interno",
    details: erro.details,
  });
};

const lerId = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw { status: 400, message: "Token inválido." } satisfies ErroController;
  return id;
};

export const listar = async (req: Request, res: Response) => {
  try {
    return res.json(await listarTokensIntegracao());
  } catch (error) {
    return responderErro(res, error);
  }
};

export const criar = async (req: Request, res: Response) => {
  try {
    const criado = await criarTokenIntegracao(req.body as DadosCriacaoTokenIntegracao);
    // O token não pode ficar em cache de proxy nem do navegador: é a única cópia dele.
    res.setHeader("Cache-Control", "no-store");
    return res.status(201).json(criado);
  } catch (error) {
    return responderErro(res, error);
  }
};

export const revogar = async (req: Request, res: Response) => {
  try {
    await revogarTokenIntegracao(lerId(req));
    return res.json({ message: "Token revogado." });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const excluir = async (req: Request, res: Response) => {
  try {
    await excluirTokenIntegracao(lerId(req));
    return res.json({ message: "Token excluído." });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const uso = async (req: Request, res: Response) => {
  try {
    return res.json({ chamadas: await listarUsoTokenIntegracao(lerId(req)) });
  } catch (error) {
    return responderErro(res, error);
  }
};

// Para quem integra conferir o token que tem nas mãos: nome e o que ele alcança.
export const descreverTokenAtual = (req: Request, res: Response) => {
  const token = obterTokenIntegracao(res);
  return res.json({ nome: token.nome, escopo: token.escopo });
};

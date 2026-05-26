import { Request, Response } from "express";
import {
  atualizarConfiguracaoSistema,
  desconectarMercadoLivre,
  obterConfiguracaoPublicaSistema,
} from "../services/configuracao.js";
import { DadosConfiguracaoSistema } from "../models/configuracao.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
  const erro = error as ErroController;

  console.error(error);

  return res.status(erro.status || 500).json({
    error: erro.message || "Erro interno",
    details: erro.details,
  });
};

export const listarConfiguracoes = async (req: Request, res: Response) => {
  try {
    const configuracao = await obterConfiguracaoPublicaSistema();

    return res.json(configuracao);
  } catch (error) {
    return responderErro(res, error);
  }
};

export const salvarConfiguracoes = async (req: Request, res: Response) => {
  try {
    const dados: DadosConfiguracaoSistema = {
      cnpj: req.body.cnpj,
      caminhoCertificado: req.body.caminhoCertificado,
      senhaCertificado: req.body.senhaCertificado,
    };

    const configuracao = await atualizarConfiguracaoSistema(dados);

    return res.json({
      message: "Configuracao salva com sucesso",
      configuracao,
    });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const desconectarML = async (req: Request, res: Response) => {
  try {
    await desconectarMercadoLivre();

    return res.json({ message: "Mercado Livre desconectado com sucesso" });
  } catch (error) {
    return responderErro(res, error);
  }
};

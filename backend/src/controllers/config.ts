import { Request, Response } from "express";
import {
  atualizarConfiguracaoSistema,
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

const converterListaLegada = (body: unknown) => {
  if (!Array.isArray(body)) {
    return body;
  }

  return body.reduce<Record<string, string>>((dados, item) => {
    if (item && typeof item.key === "string") {
      dados[item.key] = String(item.value ?? "");
    }

    return dados;
  }, {});
};

const normalizarPayloadConfiguracao = (body: unknown): DadosConfiguracaoSistema => {
  const dados = converterListaLegada(body) as Record<string, string | null | undefined>;

  return {
    cnpj: dados.cnpj ?? dados.CNPJ,
    caminhoCertificado:
      dados.caminhoCertificado ??
      dados.CAMINHO_PASTA ??
      dados.A1_CERTIFICATE_PATH,
    senhaCertificado:
      dados.senhaCertificado ??
      dados.SENHA ??
      dados.A1_CERTIFICATE_PASSWORD,
  };
};

export const listarConfiguracoes = async (req: Request, res: Response) => {
  try {
    const configuracao = await obterConfiguracaoPublicaSistema();

    return res.json(configuracao);
  } catch (error) {
    return responderErro(res, error);
  }
};

export const saveEnvKeys = async (req: Request, res: Response) => {
  try {
    const configuracao = await atualizarConfiguracaoSistema(
      normalizarPayloadConfiguracao(req.body),
    );

    return res.json({
      message: "Configuracao salva com sucesso",
      configuracao,
    });
  } catch (error) {
    return responderErro(res, error);
  }
};

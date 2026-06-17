import { Request, Response } from "express";
import {
  desconectarMercadoLivre,
  obterConfiguracaoPublicaSistema,
  obterCredenciaisMLPublicas,
  salvarCredenciaisML,
  alterarSenhaComVerificacao,
} from "../services/configuracao.js";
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

export const desconectarML = async (req: Request, res: Response) => {
  try {
    await desconectarMercadoLivre();

    return res.json({ message: "Mercado Livre desconectado com sucesso" });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const listarCredenciaisML = async (req: Request, res: Response) => {
  try {
    const credenciais = await obterCredenciaisMLPublicas();
    return res.json(credenciais);
  } catch (error) {
    return responderErro(res, error);
  }
};

export const alterarSenha = async (req: Request, res: Response) => {
  try {
    const { senhaAtual, novaSenha } = req.body as { senhaAtual?: string; novaSenha?: string };

    if (!senhaAtual || !novaSenha) {
      return res.status(400).json({ error: "senhaAtual e novaSenha são obrigatórios" });
    }

    if (novaSenha.length < 6) {
      return res.status(400).json({ error: "A nova senha deve ter pelo menos 6 caracteres" });
    }

    const { codigoRecuperacao } = await alterarSenhaComVerificacao(senhaAtual, novaSenha);
    return res.json({ message: "Senha alterada com sucesso", codigoRecuperacao });
  } catch (error) {
    return responderErro(res, error);
  }
};

export const atualizarCredenciaisML = async (req: Request, res: Response) => {
  try {
    const { clientId, clientSecret } = req.body as { clientId?: string; clientSecret?: string };

    if (!clientId || !clientSecret) {
      return res.status(400).json({ error: "clientId e clientSecret são obrigatórios" });
    }

    await salvarCredenciaisML(clientId.trim(), clientSecret.trim());
    return res.json({ message: "Credenciais salvas com sucesso" });
  } catch (error) {
    return responderErro(res, error);
  }
};

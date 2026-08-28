import { Request, Response } from "express";
import {
  desconectarMercadoLivre,
  obterConfiguracaoPublicaSistema,
  obterCredenciaisMLPublicas,
  salvarCredenciaisML,
  salvarModoHomologacaoML,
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

export const atualizarModoHomologacaoML = async (req: Request, res: Response) => {
  try {
    const { ativo } = req.body as { ativo?: unknown };

    if (typeof ativo !== "boolean") {
      return res.status(400).json({ error: "Informe 'ativo' como true ou false" });
    }

    await salvarModoHomologacaoML(ativo);

    return res.json({
      message: ativo
        ? "Modo homologação ativado: criar anúncio passa a só validar no Mercado Livre."
        : "Modo homologação desativado: criar anúncio volta a publicar no Mercado Livre.",
      modoHomologacaoML: ativo,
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
    const { clientId, clientSecret, redirectUri } = req.body as {
      clientId?: string;
      clientSecret?: string;
      redirectUri?: string;
    };

    if (!clientId?.trim()) {
      return res.status(400).json({ error: "clientId é obrigatório" });
    }

    const secret = clientSecret?.trim() || null;
    const { clientSecretConfigurado } = await obterCredenciaisMLPublicas();

    if (!secret && !clientSecretConfigurado) {
      return res.status(400).json({ error: "clientSecret é obrigatório" });
    }

    await salvarCredenciaisML(clientId.trim(), secret, redirectUri?.trim() || null);
    return res.json({ message: "Credenciais salvas com sucesso" });
  } catch (error) {
    return responderErro(res, error);
  }
};

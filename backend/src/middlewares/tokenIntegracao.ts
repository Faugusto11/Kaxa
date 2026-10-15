import { NextFunction, Request, Response } from "express";
import {
    autenticarTokenIntegracao,
    ErroTokenIntegracao,
    FalhaTokenIntegracao,
    tokenPermite,
} from "../services/tokensIntegracao.js";
import { DominioIntegracao, NivelAcessoIntegracao, TokenIntegracaoAutenticado } from "../models/tokensIntegracao.js";

// Middleware à parte do `exigirAutenticacao`, de propósito (#46/#47): o 401 de sessão carrega
// `codigo: "SESSAO_INVALIDA"`, que faz o frontend derrubar a sessão do admin. Um token de
// integração inválido é problema de quem integra, e responde com outro código.
export const CODIGO_TOKEN_INTEGRACAO_INVALIDO = "TOKEN_INTEGRACAO_INVALIDO";
export const CODIGO_ESCOPO_INSUFICIENTE = "ESCOPO_INSUFICIENTE";

const MENSAGEM_FALHA: Record<FalhaTokenIntegracao, string> = {
    ausente: "Envie o token de integração no cabeçalho Authorization: Bearer.",
    invalido: "Token de integração inválido.",
    revogado: "Este token de integração foi revogado.",
    expirado: "Este token de integração expirou.",
};

export const obterTokenIntegracao = (res: Response) => res.locals.tokenIntegracao as TokenIntegracaoAutenticado;

export const exigirTokenIntegracao = async (req: Request, res: Response, next: NextFunction) => {
    const [tipo, valor] = (req.headers.authorization ?? "").split(" ");

    try {
        if (tipo?.toLowerCase() !== "bearer" || !valor) throw new ErroTokenIntegracao("ausente");

        res.locals.tokenIntegracao = await autenticarTokenIntegracao(valor.trim());
        next();
    } catch (error) {
        if (!(error instanceof ErroTokenIntegracao)) {
            console.error("Erro ao validar token de integração:", error);
            return res.status(500).json({ error: "Erro interno" });
        }

        res.setHeader("WWW-Authenticate", 'Bearer realm="modamym"');
        return res.status(401).json({
            error: MENSAGEM_FALHA[error.motivo],
            codigo: CODIGO_TOKEN_INTEGRACAO_INVALIDO,
            motivo: error.motivo,
        });
    }
};

// Vem depois de `exigirTokenIntegracao`. "nenhum" no domínio bloqueia a rota mesmo com token válido.
export const exigirEscopo =
    (dominio: DominioIntegracao, nivel: Exclude<NivelAcessoIntegracao, "nenhum">) =>
    (req: Request, res: Response, next: NextFunction) => {
        const token = obterTokenIntegracao(res);

        if (!token || !tokenPermite(token, dominio, nivel)) {
            return res.status(403).json({
                error: `Este token não tem acesso de ${nivel} em ${dominio}.`,
                codigo: CODIGO_ESCOPO_INSUFICIENTE,
                dominio,
                nivelExigido: nivel,
            });
        }

        next();
    };

import { NextFunction, Request, Response } from "express";
import {
    autenticarTokenIntegracao,
    ErroTokenIntegracao,
    FalhaTokenIntegracao,
    tokenPermite,
} from "../services/tokensIntegracao.js";
import { DominioIntegracao, NivelAcessoIntegracao, TokenIntegracaoAutenticado } from "../models/tokensIntegracao.js";
import { ESCOPOS_OPERACOES, OperacaoIntegracao } from "../openapi/escoposIntegracaoV1.js";
import { db } from "../utils/banco.js";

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

        res.setHeader("WWW-Authenticate", 'Bearer realm="kaxa"');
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

// Todas as áreas que a operação exige, na mesma tabela que monta o openapi.json do token.
export const exigirOperacao = (operacao: OperacaoIntegracao) =>
    ESCOPOS_OPERACOES[operacao].map(([dominio, nivel]) => exigirEscopo(dominio, nivel));

// Limite por token, não por IP (o consumidor é uma máquina só), e registro de cada chamada: qual
// token, qual rota, quando e com que resultado (#47). Vem depois de `exigirTokenIntegracao`.
// O 429 tem código próprio — nunca "SESSAO_INVALIDA", que derrubaria a sessão do admin no frontend.
// shortcut: contador em memória, zera ao reiniciar o backend; basta para um processo só.
export const CODIGO_LIMITE_INTEGRACAO = "LIMITE_DE_REQUISICOES";
const LIMITE_POR_MINUTO = 60;
const janelas = new Map<number, { janela: number; total: number }>();

export const limitarEAuditarToken = (req: Request, res: Response, next: NextFunction) => {
    const token = obterTokenIntegracao(res);
    // Sem a query string: ela pode levar termo de busca, que não é dado de auditoria.
    const rota = `${req.baseUrl}${req.path}`;

    res.on("finish", () => {
        db.query(
            `insert into uso_token_integracao_externa (
                id_token_integracao_externa, metodo_uso_token_integracao_externa,
                rota_uso_token_integracao_externa, status_uso_token_integracao_externa
            ) values (?, ?, ?, ?)`,
            [token.id, req.method, rota.slice(0, 255), res.statusCode],
        ).catch((error) => console.error("Falha ao registrar uso do token de integração:", error));
    });

    const janela = Math.floor(Date.now() / 60_000);
    const atual = janelas.get(token.id);
    const total = atual?.janela === janela ? atual.total + 1 : 1;
    janelas.set(token.id, { janela, total });

    if (total > LIMITE_POR_MINUTO) {
        res.setHeader("Retry-After", "60");
        return res.status(429).json({
            error: `Limite de ${LIMITE_POR_MINUTO} requisições por minuto atingido. Tente de novo em um minuto.`,
            codigo: CODIGO_LIMITE_INTEGRACAO,
        });
    }

    next();
};

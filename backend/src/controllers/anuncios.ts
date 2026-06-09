import { Request, Response } from "express";
import {
    buscarAnuncioMercadoLivre,
    buscarUsuarioMercadoLivre,
    gerarUrlAutorizacaoMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    renovarTokenMercadoLivre,
    trocarCodigoPorTokenMercadoLivre,
} from "../utils/mercadoLivre.js";
import { buscarVinculosDisponiveis, listarAnunciosLocais, sincronizarAnunciosML, vincularAnuncio } from "../services/anuncios.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;

    console.error(error);

    return res.status(erro.status || 500).json({
        error: erro.message || "Erro interno",
        details: erro.details,
    });
};

// ======================= AUTH MERCADO LIVRE =======================

export const gerarUrlAutorizacao = async (req: Request, res: Response) => {
    try {
        const state = req.query.state?.toString();
        const urlAutorizacao = await gerarUrlAutorizacaoMercadoLivre(state);

        return res.json({ urlAutorizacao });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const iniciarLoginMercadoLivre = async (req: Request, res: Response) => {
    try {
        const state = req.query.state?.toString();
        const urlAutorizacao = await gerarUrlAutorizacaoMercadoLivre(state);

        return res.redirect(urlAutorizacao);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const autenticarMercadoLivre = async (req: Request, res: Response) => {
    // Recebe o code do callback OAuth e troca por tokens de acesso.
    const frontendUrl = process.env.FRONTEND_URL || "http://127.0.0.1:5173";

    try {
        const codigoAutorizacao = req.query.code?.toString() || req.body.codigoAutorizacao;

        if (!codigoAutorizacao) {
            if (req.method === "GET") {
                return res.redirect(`${frontendUrl}/configuracoes?ml=erro`);
            }
            return res.status(400).json({ error: "Codigo de autorizacao nao informado" });
        }

        await trocarCodigoPorTokenMercadoLivre(codigoAutorizacao);

        // Callback OAuth (GET): redireciona ao frontend com sinal de sucesso.
        if (req.method === "GET") {
            return res.redirect(`${frontendUrl}/configuracoes?ml=conectado`);
        }

        return res.json({ message: "Autenticacao realizada com sucesso. Tokens salvos no banco." });
    } catch (error) {
        if (req.method === "GET") {
            return res.redirect(`${frontendUrl}/configuracoes?ml=erro`);
        }
        return responderErro(res, error);
    }
};

export const renovarAutenticacaoMercadoLivre = async (req: Request, res: Response) => {
    try {
        const refreshToken = req.body.refreshToken || req.query.refreshToken?.toString();

        if (!refreshToken) {
            return res.status(400).json({ error: "Refresh token nao informado" });
        }

        const tokens = await renovarTokenMercadoLivre(refreshToken);

        return res.json({ message: "Token renovado com sucesso", tokens });
    } catch (error) {
        return responderErro(res, error);
    }
};

// ======================= ANÚNCIOS LOCAIS =======================

// Retorna anúncios salvos no banco local com agregação de preço e estoque.
export const listarAnuncios = async (req: Request, res: Response) => {
    try {
        const anuncios = await listarAnunciosLocais();

        return res.json({ anuncios, total: anuncios.length });
    } catch (error) {
        return responderErro(res, error);
    }
};

// ======================= INTEGRAÇÃO ML =======================

// Busca anúncios diretamente da API do Mercado Livre (sem persistência).
export const listarAnunciosML = async (req: Request, res: Response) => {
    try {
        const accessToken = await obterTokenAcessoMercadoLivre();
        const idUsuario = req.query.idUsuario?.toString();

        const sellerId = (Array.isArray(idUsuario) ? idUsuario[0] : idUsuario) || (await buscarUsuarioMercadoLivre(accessToken)).id;
        const resultado = await listarAnunciosMercadoLivre(accessToken, sellerId);

        return res.json(resultado);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Sincroniza anúncios do Mercado Livre para o banco local.
export const sincronizarML = async (req: Request, res: Response) => {
    try {
        const resultado = await sincronizarAnunciosML();

        return res.json({
            message: "Sincronizacao concluida",
            ...resultado,
        });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const listarVinculosDisponiveis = async (req: Request, res: Response) => {
    try {
        const vinculos = await buscarVinculosDisponiveis();
        return res.json(vinculos);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const vincular = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const { tipo, idFamilia, idProduto } = req.body as {
            tipo: "familia" | "produto" | "desvincular";
            idFamilia?: number;
            idProduto?: number;
        };

        if (!["familia", "produto", "desvincular"].includes(tipo)) {
            return res.status(400).json({ error: "tipo inválido" });
        }

        const idVinculo =
            tipo === "familia" ? (idFamilia ?? null) :
            tipo === "produto" ? (idProduto ?? null) :
            null;

        await vincularAnuncio(id, tipo, idVinculo);

        const acao = tipo === "desvincular" ? "desvinculado" : "vinculado";
        return res.json({ message: `Anúncio ${acao} com sucesso` });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Retorna detalhes de um anúncio específico buscando diretamente no ML.
export const buscarAnuncio = async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterTokenAcessoMercadoLivre();
        const anuncio = await buscarAnuncioMercadoLivre(accessToken, id);

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

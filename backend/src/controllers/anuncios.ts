import { Request, Response } from "express";
import {
    atualizarAnuncioMercadoLivre,
    atualizarStatusAnuncioMercadoLivre,
    buscarAnuncioMercadoLivre,
    buscarUsuarioMercadoLivre,
    gerarUrlAutorizacaoMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    publicarAnuncioMercadoLivre,
    renovarTokenMercadoLivre,
    trocarCodigoPorTokenMercadoLivre,
} from "../services/mercadoLivre.js";

type ErroController = {
    status?: number;
    message?: string;
    details?: unknown;
};

const responderErro = (res: Response, error: unknown) => {
    // Mantém uma resposta HTTP consistente para erros locais e erros vindos do Mercado Livre.
    const erro = error as ErroController;

    console.error(error);

    return res.status(erro.status || 500).json({
        error: erro.message || "Erro interno",
        details: erro.details,
    });
};

const obterAccessTokenDaRequisicao = async (req: Request) => {
    // Prioriza Bearer token; se não vier, renova usando refreshToken para facilitar testes e integração.
    const accessToken = req.headers.authorization?.replace("Bearer ", "");

    if (accessToken) {
        return accessToken;
    }

    return obterTokenAcessoMercadoLivre(req.body.refreshToken || req.query.refreshToken?.toString());
};

const obterParametroTexto = (valor: string | string[] | undefined) => {
    // Normaliza parâmetros do Express, que podem chegar como string ou array.
    if (Array.isArray(valor)) {
        return valor[0];
    }

    return valor;
};

const obterDadosAnuncio = (req: Request) => {
    // Remove campos de autenticação para não enviá-los por engano no payload do anúncio.
    if (req.body.dadosAnuncio) {
        return req.body.dadosAnuncio;
    }

    const { refreshToken, codigoAutorizacao, ...dadosAnuncio } = req.body;
    return dadosAnuncio;
};

export const gerarUrlAutorizacao = async (req: Request, res: Response) => {
    // Entrega ao frontend a URL em que o vendedor autoriza o app no Mercado Livre.
    try {
        const state = req.query.state?.toString();
        const urlAutorizacao = gerarUrlAutorizacaoMercadoLivre(state);

        return res.json({ urlAutorizacao });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const iniciarLoginMercadoLivre = async (req: Request, res: Response) => {
    // Inicia o OAuth diretamente pelo backend, sem o frontend montar a URL.
    try {
        const state = req.query.state?.toString();
        const urlAutorizacao = gerarUrlAutorizacaoMercadoLivre(state);

        return res.redirect(urlAutorizacao);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const autenticarMercadoLivre = async (req: Request, res: Response) => {
    // Recebe o code do callback OAuth e troca por tokens de acesso.
    try {
        const codigoAutorizacao = req.query.code?.toString() || req.body.codigoAutorizacao;

        if (!codigoAutorizacao) {
            return res.status(400).json({ error: "Codigo de autorizacao nao informado" });
        }

        const tokens = await trocarCodigoPorTokenMercadoLivre(codigoAutorizacao);

        return res.json({
            message: "Autenticacao realizada com sucesso. Tokens salvos no banco.",
            tokens,
        });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const renovarAutenticacaoMercadoLivre = async (req: Request, res: Response) => {
    // Renova tokens manualmente; útil enquanto não há persistência automática no banco.
    try {
        const refreshToken = req.body.refreshToken || req.query.refreshToken?.toString();

        if (!refreshToken) {
            return res.status(400).json({ error: "Refresh token nao informado" });
        }

        const tokens = await renovarTokenMercadoLivre(refreshToken);

        return res.json({
            message: "Token renovado com sucesso",
            tokens,
        });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const listarAnuncios = async (req: Request, res: Response) => {
    // Lista anúncios ativos; quando idUsuario não vem, busca o usuário autenticado primeiro.
    try {
        const accessToken = await obterAccessTokenDaRequisicao(req);
        const idUsuario = req.query.idUsuario?.toString();

        if (idUsuario) {
            const anuncios = await listarAnunciosMercadoLivre(accessToken, idUsuario);
            return res.json(anuncios);
        }

        const usuario = await buscarUsuarioMercadoLivre(accessToken);
        const anuncios = await listarAnunciosMercadoLivre(accessToken, usuario.id);

        return res.json(anuncios);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const buscarAnuncio = async (req: Request, res: Response) => {
    // Retorna detalhes de um anúncio específico para edição ou sincronização.
    try {
        const id = obterParametroTexto(req.params.id);

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterAccessTokenDaRequisicao(req);
        const anuncio = await buscarAnuncioMercadoLivre(accessToken, id);

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const cadastrarAnuncio = async (req: Request, res: Response) => {
    // Publica anúncio no Mercado Livre usando os dados enviados pelo frontend.
    try {
        const accessToken = await obterAccessTokenDaRequisicao(req);
        const dadosAnuncio = obterDadosAnuncio(req);
        const anuncio = await publicarAnuncioMercadoLivre(accessToken, dadosAnuncio);

        return res.status(201).json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const editarAnuncio = async (req: Request, res: Response) => {
    // Envia alterações permitidas para um anúncio já existente.
    try {
        const id = obterParametroTexto(req.params.id);

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterAccessTokenDaRequisicao(req);
        const dadosAnuncio = obterDadosAnuncio(req);
        const anuncio = await atualizarAnuncioMercadoLivre(accessToken, id, dadosAnuncio);

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const pausarAnuncio = async (req: Request, res: Response) => {
    // Pausa o anúncio no Mercado Livre sem removê-lo do histórico.
    try {
        const id = obterParametroTexto(req.params.id);

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterAccessTokenDaRequisicao(req);
        const anuncio = await atualizarStatusAnuncioMercadoLivre(accessToken, id, "paused");

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const reativarAnuncio = async (req: Request, res: Response) => {
    // Reativa um anúncio pausado quando ele volta a poder vender.
    try {
        const id = obterParametroTexto(req.params.id);

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterAccessTokenDaRequisicao(req);
        const anuncio = await atualizarStatusAnuncioMercadoLivre(accessToken, id, "active");

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const deletarAnuncio = async (req: Request, res: Response) => {
    // Encerra o anúncio no Mercado Livre; o nome segue o endpoint atual do projeto.
    try {
        const id = obterParametroTexto(req.params.id);

        if (!id) {
            return res.status(400).json({ error: "Codigo do anuncio nao informado" });
        }

        const accessToken = await obterAccessTokenDaRequisicao(req);
        const anuncio = await atualizarStatusAnuncioMercadoLivre(accessToken, id, "closed");

        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

import { Request, Response } from "express";
import {
    buscarAnuncioMercadoLivre,
    buscarUsuarioMercadoLivre,
    enviarImagemMercadoLivre,
    gerarUrlAutorizacaoMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    renovarTokenMercadoLivre,
    trocarCodigoPorTokenMercadoLivre,
} from "../utils/mercadoLivre.js";
import { alterarStatusAnuncio, buscarAnuncioDetalhe, buscarVinculosDisponiveis, editarAnuncio, listarAnunciosLocais, sincronizarAnunciosML, vincularAnuncio } from "../services/anuncios.js";
import { EdicaoAnuncio } from "../models/anuncios.js";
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
    // Resposta em streaming NDJSON: uma linha JSON por evento. O front lê incrementalmente para
    // exibir a barra de progresso. Eventos: {tipo:"progresso",feito,total,percent} e, no fim,
    // {tipo:"fim",...resultado} ou {tipo:"erro",error}.
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no"); // evita buffering em proxies (ex.: nginx)

    const escrever = (evento: Record<string, unknown>) => res.write(JSON.stringify(evento) + "\n");

    try {
        const resultado = await sincronizarAnunciosML((feito, total) => {
            const percent = total > 0 ? Math.round((feito / total) * 100) : 100;
            escrever({ tipo: "progresso", feito, total, percent });
        });

        escrever({ tipo: "fim", message: "Sincronizacao concluida", ...resultado });
        return res.end();
    } catch (error) {
        const err = error as { status?: number; message?: string };
        escrever({ tipo: "erro", error: err?.message ?? "Erro ao sincronizar." });
        return res.end();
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

// Retorna o anúncio local com seus itens (variações) para preencher a tela de edição.
export const detalharAnuncio = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const anuncio = await buscarAnuncioDetalhe(id);
        return res.json(anuncio);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Edita o anúncio: envia ao Mercado Livre (se importado) e persiste localmente.
export const editar = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const dados = req.body as EdicaoAnuncio;
        const anuncio = await editarAnuncio(id, dados);

        return res.json({ message: "Anúncio atualizado com sucesso", anuncio });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Recebe o binário da imagem (express.raw) e encaminha ao Mercado Livre, retornando a URL gerada.
export const enviarImagem = async (req: Request, res: Response) => {
    try {
        const tipoMime = (req.headers["content-type"] || "").toString();
        if (!/^image\/(jpe?g|png)$/i.test(tipoMime)) {
            return res.status(400).json({ error: "Formato inválido. Use JPG, JPEG ou PNG." });
        }

        const buffer = req.body as Buffer;
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
            return res.status(400).json({ error: "Imagem vazia" });
        }

        const nomeArquivo = (req.headers["x-nome-arquivo"] || "imagem.jpg").toString();
        const accessToken = await obterTokenAcessoMercadoLivre();
        const imagem = await enviarImagemMercadoLivre(accessToken, buffer, nomeArquivo, tipoMime);

        if (!imagem.url) {
            return res.status(502).json({ error: "Mercado Livre não retornou URL da imagem" });
        }

        return res.json(imagem);
    } catch (error) {
        return responderErro(res, error);
    }
};

// Altera apenas o status do anúncio (pausar / ativar / encerrar).
export const alterarStatus = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: "id inválido" });
        }

        const { status } = req.body as { status: "ativo" | "pausado" | "encerrado" };
        if (!["ativo", "pausado", "encerrado"].includes(status)) {
            return res.status(400).json({ error: "status inválido" });
        }

        await alterarStatusAnuncio(id, status);
        return res.json({ message: "Status atualizado com sucesso", status });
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

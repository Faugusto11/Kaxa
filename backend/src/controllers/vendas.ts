import { Request, Response } from "express";
import {
    buscarVendaDetalhe,
    baixarEtiquetaVenda,
    baixarNotaFiscalVenda,
    emitirNotaFiscalVenda,
    cancelarVendaManual,
    consultarDocumentosVenda,
    editarVendaManual,
    excluirVendaManual,
    listarVendas,
    registrarVendaManual,
    sincronizarVendasML,
} from "../services/vendas.js";
import { listarEnvios } from "../services/envios.js";
import { FiltroVendas } from "../models/vendas.js";
import { verificarAlertas } from "../services/alertas.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;
    console.error(error);
    return res.status(erro.status || 500).json({ error: erro.message || "Erro interno", details: erro.details });
};

const filtrosDaQuery = (req: Request): FiltroVendas => ({
    data_de: typeof req.query.data_de === "string" ? req.query.data_de : undefined,
    data_ate: typeof req.query.data_ate === "string" ? req.query.data_ate : undefined,
    status: req.query.status === "pago" || req.query.status === "cancelado" ? req.query.status : undefined,
    id_anuncio: req.query.id_anuncio ? Number(req.query.id_anuncio) : undefined,
    id_produto: req.query.id_produto ? Number(req.query.id_produto) : undefined,
    origem: req.query.origem === "manual" || req.query.origem === "mercado_livre" ? req.query.origem : undefined,
    busca: typeof req.query.busca === "string" ? req.query.busca : undefined,
});

export const listar = async (req: Request, res: Response) => {
    try {
        const vendas = await listarVendas(filtrosDaQuery(req));
        return res.json({ vendas });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Situação dos envios do ML, para separar a lista de vendas em hoje/próximos/trânsito/finalizadas.
export const envios = async (_req: Request, res: Response) => {
    try {
        return res.json(await listarEnvios());
    } catch (error) {
        return responderErro(res, error);
    }
};

export const buscar = async (req: Request, res: Response) => {
    try {
        const venda = await buscarVendaDetalhe(String(req.params.id));
        return res.json(venda);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const sincronizar = async (_req: Request, res: Response) => {
    try {
        const resultado = await sincronizarVendasML();
        return res.json(resultado);
    } catch (error) {
        return responderErro(res, error);
    }
};

const idDaRota = (req: Request) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw { status: 400, message: "Venda inválida" } as ErroController;
    return id;
};

export const registrarManual = async (req: Request, res: Response) => {
    try {
        const venda = await registrarVendaManual(req.body);
        void verificarAlertas();
        return res.status(201).json(venda);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const editarManual = async (req: Request, res: Response) => {
    try {
        const venda = await editarVendaManual(idDaRota(req), req.body);
        void verificarAlertas();
        return res.json(venda);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const cancelarManual = async (req: Request, res: Response) => {
    try {
        const venda = await cancelarVendaManual(idDaRota(req));
        void verificarAlertas();
        return res.json(venda);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const excluirManual = async (req: Request, res: Response) => {
    try {
        await excluirVendaManual(idDaRota(req));
        void verificarAlertas();
        return res.status(204).send();
    } catch (error) {
        return responderErro(res, error);
    }
};

export const documentos = async (req: Request, res: Response) => {
    try {
        return res.json(await consultarDocumentosVenda(idDaRota(req)));
    } catch (error) {
        return responderErro(res, error);
    }
};

// "inline": abre no visualizador de PDF do navegador, de onde dá para imprimir ou salvar.
const servirPdf = (res: Response, { pdf, nome }: { pdf: Buffer; nome: string }) => {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nome}"`);
    return res.send(pdf);
};

export const notaFiscal = async (req: Request, res: Response) => {
    try {
        return servirPdf(res, await baixarNotaFiscalVenda(idDaRota(req)));
    } catch (error) {
        return responderErro(res, error);
    }
};

// Só pede a emissão: quem emite é o Faturador, e a nota aparece em "documentos" quando sair.
export const emitirNota = async (req: Request, res: Response) => {
    try {
        await emitirNotaFiscalVenda(idDaRota(req));
        return res.status(202).json({ ok: true });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const etiqueta = async (req: Request, res: Response) => {
    try {
        return servirPdf(res, await baixarEtiquetaVenda(idDaRota(req)));
    } catch (error) {
        return responderErro(res, error);
    }
};

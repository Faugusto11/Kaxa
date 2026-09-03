import { Request, Response } from "express";
import {
    buscarCompraDetalhe,
    custosAusentesFinanceiro,
    definirIgnorarCustoAnuncioItem,
    listarCompras,
    lucroPorAgrupamento,
    resumoFinanceiro,
} from "../services/financeiro.js";
import { listarVendas } from "../services/vendas.js";
import { AgrupamentoLucro, FiltroCompras, FiltroFinanceiro } from "../models/financeiro.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;
    console.error(error);
    return res.status(erro.status || 500).json({ error: erro.message || "Erro interno", details: erro.details });
};

const AGRUPAMENTOS_VALIDOS: AgrupamentoLucro[] = ["produto", "familia", "anuncio", "dia", "semana", "mes"];

const filtrosDaQuery = (req: Request): FiltroFinanceiro => ({
    data_de: typeof req.query.data_de === "string" ? req.query.data_de : undefined,
    data_ate: typeof req.query.data_ate === "string" ? req.query.data_ate : undefined,
    id_anuncio: req.query.id_anuncio ? Number(req.query.id_anuncio) : undefined,
    id_familia: req.query.id_familia ? Number(req.query.id_familia) : undefined,
    id_produto: req.query.id_produto ? Number(req.query.id_produto) : undefined,
});

const buscaDaQuery = (req: Request): string | undefined =>
    typeof req.query.busca === "string" ? req.query.busca : undefined;

export const resumo = async (req: Request, res: Response) => {
    try {
        const dados = await resumoFinanceiro(filtrosDaQuery(req));
        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
};

export const vendas = async (req: Request, res: Response) => {
    try {
        const filtros = filtrosDaQuery(req);
        const dados = await listarVendas({ ...filtros, status: "pago", busca: buscaDaQuery(req) });
        return res.json({ vendas: dados });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const lucro = async (req: Request, res: Response) => {
    try {
        const agruparPorQuery = req.query.agrupar_por;
        const agruparPor: AgrupamentoLucro = AGRUPAMENTOS_VALIDOS.includes(agruparPorQuery as AgrupamentoLucro)
            ? (agruparPorQuery as AgrupamentoLucro)
            : "produto";

        const dados = await lucroPorAgrupamento(filtrosDaQuery(req), agruparPor);
        return res.json({ agrupado_por: agruparPor, linhas: dados });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const custos = async (req: Request, res: Response) => {
    try {
        const dados = await custosAusentesFinanceiro(filtrosDaQuery(req));
        return res.json({ itens_com_custo_ausente: dados });
    } catch (error) {
        return responderErro(res, error);
    }
};

// Dispensa (ou reativa) o aviso de custo ausente de um anúncio. É PATCH em anuncio_item, mas mora
// no financeiro porque é a tela do financeiro que levanta e que dispensa o aviso.
export const ignorarCustoAusente = async (req: Request, res: Response) => {
    try {
        const idAnuncioItem = Number(req.params.id);
        if (!Number.isInteger(idAnuncioItem) || idAnuncioItem <= 0) {
            return res.status(400).json({ error: "Item de anúncio inválido" });
        }
        if (typeof req.body?.ignorar !== "boolean") {
            return res.status(400).json({ error: "Informe 'ignorar' como true ou false" });
        }

        await definirIgnorarCustoAnuncioItem(idAnuncioItem, req.body.ignorar);
        return res.json({ id_anuncio_item: idAnuncioItem, ignorado: req.body.ignorar });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const compras = async (req: Request, res: Response) => {
    try {
        const filtros: FiltroCompras = {
            data_de: typeof req.query.data_de === "string" ? req.query.data_de : undefined,
            data_ate: typeof req.query.data_ate === "string" ? req.query.data_ate : undefined,
            id_produto: req.query.id_produto ? Number(req.query.id_produto) : undefined,
            busca: buscaDaQuery(req),
        };
        const dados = await listarCompras(filtros);
        return res.json({ compras: dados });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const compraDetalhe = async (req: Request, res: Response) => {
    try {
        const dados = await buscarCompraDetalhe(String(req.params.id));
        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
};

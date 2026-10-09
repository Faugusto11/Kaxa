import { Request, Response } from "express";
import {
    aderirCampanha,
    criarDescontoProprio,
    listarCampanhasEPromocoes,
    listarItensAnuncioParaPromocao,
    removerDescontoProprio,
    sairCampanha,
} from "../services/promocoes.js";
import { AdesaoCampanha, DescontoProprio } from "../models/promocoes.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;

    console.error(error);

    return res.status(erro.status || 500).json({
        error: erro.message || "Erro interno",
        details: erro.details,
    });
};

const codigoItem = (req: Request) => String(req.params.codigoItem ?? "").toUpperCase();

export const listar = async (_req: Request, res: Response) => {
    try {
        return res.status(200).json(await listarCampanhasEPromocoes());
    } catch (error) {
        return responderErro(res, error);
    }
};

export const listarItensAnuncio = async (req: Request, res: Response) => {
    try {
        return res.status(200).json(await listarItensAnuncioParaPromocao(Number(req.params.id)));
    } catch (error) {
        return responderErro(res, error);
    }
};

export const criarDesconto = async (req: Request, res: Response) => {
    try {
        await criarDescontoProprio(codigoItem(req), req.body as DescontoProprio);
        return res.status(201).json({ message: "Desconto criado no Mercado Livre" });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const removerDesconto = async (req: Request, res: Response) => {
    try {
        await removerDescontoProprio(codigoItem(req));
        return res.status(200).json({ message: "Desconto removido do Mercado Livre" });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const aderir = async (req: Request, res: Response) => {
    try {
        await aderirCampanha(codigoItem(req), {
            ...(req.body as Omit<AdesaoCampanha, "codigo_campanha">),
            codigo_campanha: String(req.params.codigoCampanha ?? ""),
        });
        return res.status(201).json({ message: "Anúncio incluído na campanha" });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const sair = async (req: Request, res: Response) => {
    try {
        await sairCampanha(codigoItem(req), String(req.params.codigoCampanha ?? ""), String(req.query.tipo ?? ""));
        return res.status(200).json({ message: "Anúncio retirado da campanha" });
    } catch (error) {
        return responderErro(res, error);
    }
};

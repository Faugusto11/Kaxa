import { Request, Response } from "express";
import { criarAlerta, editarAlerta, excluirAlerta, listarAlertas, validarDadosAlerta } from "../services/alertas.js";
import { ErroController } from "../models/utils.js";

const responderErro = (res: Response, error: unknown) => {
    const erro = error as ErroController;
    if (!erro.status) console.error(error);
    return res.status(erro.status || 500).json({ error: erro.message || "Erro interno" });
};

const idDaRota = (req: Request) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw { status: 400, message: "Alerta inválido." } as ErroController;
    return id;
};

export const listar = async (_req: Request, res: Response) => {
    try {
        return res.json(await listarAlertas());
    } catch (error) {
        return responderErro(res, error);
    }
};

export const criar = async (req: Request, res: Response) => {
    try {
        const id = await criarAlerta(validarDadosAlerta(req.body ?? {}));
        return res.status(201).json({ id });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const editar = async (req: Request, res: Response) => {
    try {
        await editarAlerta(idDaRota(req), validarDadosAlerta(req.body ?? {}));
        return res.json({ ok: true });
    } catch (error) {
        return responderErro(res, error);
    }
};

export const excluir = async (req: Request, res: Response) => {
    try {
        await excluirAlerta(idDaRota(req));
        return res.status(204).end();
    } catch (error) {
        return responderErro(res, error);
    }
};

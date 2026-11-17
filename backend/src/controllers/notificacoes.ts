import { Request, Response } from "express";
import {
    buscarPreferenciasNotificacao,
    conectarStreamNotificacoes,
    listarNotificacoes,
    marcarNotificacaoLida,
    marcarTodasNotificacoesLidas,
    salvarPreferenciasNotificacao,
} from "../services/notificacoes.js";
import type { GrupoNotificacao } from "../models/notificacoes.js";

const GRUPOS: GrupoNotificacao[] = ["alertas", "vendas", "geral"];

const responderErro = (res: Response, error: unknown) => {
    console.error(error);
    return res.status(500).json({ error: "Erro ao carregar notificações." });
};

export const listar = async (req: Request, res: Response) => {
    try {
        const grupo = GRUPOS.includes(req.query.grupo as GrupoNotificacao) ? (req.query.grupo as GrupoNotificacao) : undefined;
        const porPagina = Math.min(100, Math.max(1, Number(req.query.por_pagina) || 30));
        const pagina = Math.max(0, Number(req.query.pagina) || 0);
        return res.json(await listarNotificacoes({ grupo, limite: porPagina, deslocamento: pagina * porPagina }));
    } catch (error) {
        return responderErro(res, error);
    }
};

export const stream = (_req: Request, res: Response) => conectarStreamNotificacoes(res);

export const marcarLida = async (req: Request, res: Response) => {
    try {
        await marcarNotificacaoLida(Number(req.params.id));
        return res.status(204).end();
    } catch (error) {
        return responderErro(res, error);
    }
};

export const marcarTodas = async (_req: Request, res: Response) => {
    try {
        await marcarTodasNotificacoesLidas();
        return res.status(204).end();
    } catch (error) {
        return responderErro(res, error);
    }
};

export const preferencias = async (_req: Request, res: Response) => {
    try {
        return res.json(await buscarPreferenciasNotificacao());
    } catch (error) {
        return responderErro(res, error);
    }
};

export const salvarPreferencias = async (req: Request, res: Response) => {
    try {
        const { mostrar, som } = req.body ?? {};
        if (typeof mostrar !== "boolean" || typeof som !== "boolean") {
            return res.status(400).json({ error: "Informe 'mostrar' e 'som'." });
        }
        return res.json(await salvarPreferenciasNotificacao({ mostrar, som }));
    } catch (error) {
        return responderErro(res, error);
    }
};

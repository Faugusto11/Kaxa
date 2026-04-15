import { Request, Response } from "express";
import { getNFe } from "../services/sefaz.js";

export const postProduct = async (req: Request, res: Response) => {
    try {
        const NFeCode = req.body.NFeCode;
        const nfeData = await getNFe(NFeCode);
        res.json(nfeData);
    } catch (error) {
        console.error(error);
    }
}

export const editProduct = async (req: Request, res: Response) => {
    try {
        // Lógica para editar um produto
    } catch (error) {
        console.error(error);
    }
}

export const deleteProduct = async (req: Request, res: Response) => {
    try {
        // Lógica para deletar um produto
    } catch (error) {
        console.error(error);
    }
}
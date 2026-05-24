import { Request, Response } from "express";
import { db } from "../utils/banco.js";

export const buscaTodasCategorias = async (req: Request, res: Response) => {
  let conn;
  try {
    conn = await db.getConnection();
    const rows = await conn.query("SELECT * from categoria");
    res.status(200).json({ categorias: rows });
  } catch (error) {
    console.error(error);
  } finally {
    conn?.release();
  }
};

export const cadastrarCategoria = async (req: Request, res: Response) => {
  try {
    // Lógica para criar uma categoria
  } catch (error) {
    console.error(error);
  }
};

export const editarCategoria = async (req: Request, res: Response) => {
  try {
    // Lógica para editar uma categoria
  } catch (error) {
    console.error(error);
  }
};

export const deletarCategoria = async (req: Request, res: Response) => {
  try {
    // Lógica para deletar uma categoria
  } catch (error) {
    console.error(error);
  }
};

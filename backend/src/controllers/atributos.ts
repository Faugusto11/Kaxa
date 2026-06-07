import { Request, Response } from "express";
import { db } from "../utils/banco.js";

export const buscaTodosAtributos = async (req: Request, res: Response) => {
  try {
    const rows = await db.query(
      `SELECT a.id_atributo, a.nome_atributo, a.codigo_atributo_ml, a.id_unidade, u.nome_unidade
       FROM atributo a
       LEFT JOIN unidade u ON u.id_unidade = a.id_unidade
       ORDER BY a.nome_atributo ASC`,
    );
    return res.status(200).json({ atributos: rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Erro interno" });
  }
};

export const buscaTodasUnidades = async (req: Request, res: Response) => {
  try {
    const rows = await db.query(
      `SELECT id_unidade, nome_unidade FROM unidade ORDER BY nome_unidade ASC`,
    );
    return res.status(200).json({ unidades: rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Erro interno" });
  }
};

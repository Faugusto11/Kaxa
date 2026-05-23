import { Request, Response } from "express";
import { db } from "../utils/banco.js";

export const buscaTodasFamilias = async (req: Request, res: Response) => {
  let conn;
  try {
    conn = await db.getConnection();
    const rows = await conn.query("SELECT * from familia");
    res.status(200).json({ families: rows });
  } catch (error) {
    console.error(error);
  } finally {
    conn?.release();
  }
};

export const cadastrarFamilia = async (req: Request, res: Response) => {
  let conn;
  try {
    const { nomeFamilia } = req.body;

    conn = await db.getConnection();

    const query = `INSERT INTO familia (nome_familia) VALUES (?)`;
    const values = [nomeFamilia];

    const result = await conn.query(query, values);

    console.log(result);

    return res.status(201).json({
      message: "família criada com sucesso",
    });
  } catch (error) {
    console.error(error);
  } finally {
    conn?.release();
  }
};

export const editarFamilia = async (req: Request, res: Response) => {
  try {
    // Lógica para editar uma família
  } catch (error) {
    console.error(error);
  }
};

export const deletarFamilia = async (req: Request, res: Response) => {
  let conn;
  try {
    const { id } = req.params;
    conn = await db.getConnection();

    const query = `DELETE FROM familia WHERE id_familia = ?`;
    const values = [id];

    const result = await conn.query(query, values);

    console.log(result);

    return res.status(200).json({
      message: "família deletada com sucesso",
    });
  } catch (error) {
    console.error(error);
  } finally {
    conn?.release();
  }
};

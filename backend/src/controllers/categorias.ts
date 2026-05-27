import { Request, Response } from "express";
import { db } from "../utils/banco.js";
import { AtributoModel } from "../models/categorias.js";

export const buscaTodasCategorias = async (req: Request, res: Response) => {
  let conn;
  try {
    conn = await db.getConnection();
    const rows = await conn.query("SELECT * from categoria");
    console.log(rows)
    res.status(200).json({ categorias: rows });
  } catch (error) {
    console.error(error);
  } finally {
    conn?.release();
  }
};

export const cadastrarCategoria = async (req: Request, res: Response) => {
  let conn
  try {
    const body: { categoria: string, atributos: AtributoModel[] } = req.body

    conn = await db.getConnection();

    const query = `INSERT INTO categoria (nome_categoria) VALUES (?)`;

    if (!body.categoria) {
      return res.status(400).json({
        error: "Categoria exige nome_categoria",
      });
    }

    const values = [body.categoria];
    const result = await conn.query(query, values);

    console.log(result)

    if (result && body.atributos) {
      const query = `INSERT INTO categoria_atributo (
            id_categoria, id_atributo, obrigatorio_categoria_atributo, variante_categoria_atributo,
            ordem_categoria_atributo
        ) VALUES (?, ?, ?, ?, ?)`;

      for (const atributo of body.atributos) {
        if (!atributo.id_atributo || !atributo.id_categoria) {
          return res.status(400).json({
            error: "Categoria exige id_categoria, id_atributo",
          });
        }

        const values = [
          atributo.id_atributo,
          atributo.id_categoria,
          atributo.obrigatorio_categoria_atributo ?? false,
          atributo.variante_categoria_atributo ?? false,
          atributo.ordem_categoria_atributo ?? 0,
        ];
        const result = await conn.query(query, values);
      }

    } else {
      return res.status(400).json({
        message: "Forneça atributos para cadastrar uma categoria",
      });
    }
    return res.status(201).json({
      message: "Categoria adicionada com sucesso",
    });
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

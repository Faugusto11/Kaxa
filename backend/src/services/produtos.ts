import { ProductModel } from "../models/produtos.js";
import { db } from "../utils/banco.js";
import { StatusCode } from "../utils/http-helper.js";

export async function serviceCadastrarProdutoManual(produtos: ProductModel[]) {
  let message = "";
  let status = StatusCode.badRequest;

  try {
    if (!Array.isArray(produtos) || produtos.length === 0) {
      status = StatusCode.badRequest;
      message = "Informe ao menos um produto";
      return { status, message };
    }

    const query = `INSERT INTO produto (
            id_familia, id_categoria, nome_produto, quantidade_produto,
            custo_produto, sku_produto, gtin_produto, ncm_produto, cest_produto
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    for (const p of produtos) {
      if (!p.id_categoria || !p.nome_produto || !p.sku_produto) {
        status = StatusCode.badRequest
        message = "Produto manual exige id_categoria, nome_produto e sku_produto"
        return { status, message }
      }

      const values = [
        p.id_familia ?? null,
        p.id_categoria,
        p.nome_produto,
        p.quantidade_produto ?? 0,
        p.custo_produto ?? 0,
        p.sku_produto,
        p.gtin_produto ?? null,
        p.ncm_produto ?? null,
        p.cest_produto ?? null,
      ];

      const resultado = (await db.query(query, values)) as {
        affectedRows: number | bigint;
        insertId: number | bigint;
      };

      const idProduto = Number(resultado.insertId);
      if (idProduto && p.atributos?.length) {
        for (const attr of p.atributos) {
          if (!attr.valor?.trim()) continue;
          await db.query(
            `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE valor_produto_atributo_opcao = VALUES(valor_produto_atributo_opcao)`,
            [idProduto, attr.id_atributo, attr.valor.trim()],
          );
        }
      }
    }

    status = StatusCode.created
    message = "Produto criado com sucesso"

    return { status, message };

  } catch (error) {
    console.log(error);
    return { status, message };
  }
}

export async function serviceEditarProduto(p: ProductModel) {
  let message = "Erro";
  let status = 400;
  try {
    const query = `UPDATE produto SET
    id_familia = ?,
    id_categoria = ?,
    nome_produto = ?,
    quantidade_produto = ?,
    custo_produto = ?,
    sku_produto = ?,
    gtin_produto = ?,
    ncm_produto = ?,
    cest_produto = ?
    WHERE id_produto = ?`;

    const values = [
      p.id_familia,
      p.id_categoria,
      p.nome_produto,
      p.quantidade_produto,
      p.custo_produto,
      p.sku_produto,
      p.gtin_produto,
      p.ncm_produto,
      p.cest_produto,
      p.id_produto,
    ];

    const resultado = (await db.query(query, values)) as {
      affectedRows: number | bigint;
    };

    if (Number(resultado.affectedRows) === 0) {
      message = "Erro ao encontrar produto";
      status = 404;
    } else {
      await db.query(
        `DELETE FROM produto_atributo_opcao WHERE id_produto = ?`,
        [p.id_produto],
      );
      if (p.atributos?.length) {
        for (const attr of p.atributos) {
          if (!attr.valor?.trim()) continue;
          await db.query(
            `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
             VALUES (?, ?, ?)`,
            [p.id_produto, attr.id_atributo, attr.valor.trim()],
          );
        }
      }
      message = "Produto editado com sucesso";
      status = 200;
    }
    return { status, message };
  } catch (error) {
    console.log(error);
    return { status, message };
  }
}

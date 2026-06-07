import { Request, Response } from "express";
import { parseNFeXmlDireto } from "../utils/xml.js";
import { db } from "../utils/banco.js";
import { ProductModel } from "../models/produtos.js";
import { serviceCadastrarProdutoManual, serviceEditarProduto } from "../services/produtos.js";
import { StatusCode } from "../utils/http-helper.js";

export const buscaTodosProdutos = async (req: Request, res: Response) => {
  let conn;
  try {
    conn = await db.getConnection();
    const rows = await conn.query("SELECT * from produto");
    res.status(200).json({ produtos: rows });
  } catch (error) {
    console.error(error);
  } finally {
    conn?.release();
  }
};

export const cadastrarProduto = async (req: Request, res: Response) => {
  try {
    const { produtos } = req.body;
    const { status, message } = await serviceCadastrarProdutoManual(produtos);
    res.status(status).json(message);
  } catch (error) {
    console.error(error);
    return res.status(StatusCode.serverError).json({ error: "Erro interno" });
  }
};

// ── Recebe XML da NF-e enviado pelo usuário e retorna dados parseados ─────────
export const uploadXmlNFe = async (req: Request, res: Response) => {
  try {
    const { xml } = req.body;
    if (!xml || typeof xml !== "string") {
      return res
        .status(400)
        .json({ error: "Envie o conteúdo do XML no campo 'xml'." });
    }
    const nfeData = parseNFeXmlDireto(xml);
    return res.json(nfeData);
  } catch (error: any) {
    console.error("Erro ao processar XML:", error);
    return res
      .status(422)
      .json({ error: error?.message ?? "Erro ao processar o XML." });
  }
};

// ── Salva NF-e revisada no estoque ────────────────────────────────────────────
export const cadastrarPorNFe = async (req: Request, res: Response) => {
  let conn;
  try {
    const { chave_nfe, fornecedor, data_emissao, itens } = req.body;

    if (
      !chave_nfe ||
      !fornecedor ||
      !Array.isArray(itens) ||
      itens.length === 0
    ) {
      return res.status(400).json({ error: "Dados da NF-e incompletos" });
    }

    const chaveClean = String(chave_nfe).replace(/\D/g, "");

    conn = await db.getConnection();
    await conn.beginTransaction();

    const entradaResult = (await conn.query(
      `INSERT INTO entrada_estoque
                (origem_entrada_estoque, chave_nfe_entrada_estoque, fornecedor_entrada_estoque, data_entrada_estoque, observacao_entrada_estoque)
             VALUES (?, ?, ?, ?, ?)`,
      [
        "NFE",
        chaveClean,
        fornecedor,
        data_emissao || new Date(),
        "Importado via NF-e",
      ],
    )) as any;
    const idEntrada = Number(entradaResult.insertId);

    const produtosProcessados: {
      id_produto: number;
      nome: string;
      novo: boolean;
    }[] = [];

    for (const item of itens) {
      let idProduto: number | null = null;

      if (item.gtin) {
        const prodRows = (await conn.query(
          "SELECT id_produto FROM produto WHERE gtin_produto = ? LIMIT 1",
          [item.gtin],
        )) as any[];
        if (prodRows.length > 0) {
          idProduto = Number(prodRows[0].id_produto);
        }
      }

      if (!idProduto) {
        const sku = item.gtin
          ? `NFE-${String(item.gtin).substring(0, 13)}`
          : `NFE-${Date.now()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

        if (!item.id_categoria) {
          await conn.rollback();
          return res.status(400).json({ error: `Item "${item.nome_produto}" sem categoria definida.` });
        }

        const insResult = (await conn.query(
          `INSERT INTO produto
                        (id_categoria, nome_produto, quantidade_produto, custo_produto, sku_produto, gtin_produto, ncm_produto, cest_produto)
                     VALUES (?, ?, 0, ?, ?, ?, ?, ?)`,
          [
            Number(item.id_categoria),
            item.nome_produto,
            Number(item.custo_unitario ?? 0),
            sku,
            item.gtin ?? null,
            item.ncm ?? null,
            item.cest ?? null,
          ],
        )) as any;
        idProduto = Number(insResult.insertId);
        produtosProcessados.push({
          id_produto: idProduto,
          nome: item.nome_produto,
          novo: true,
        });

        if (item.atributos?.length) {
          for (const attr of item.atributos as { id_atributo: number; valor: string }[]) {
            if (!attr.valor?.trim()) continue;
            await conn.query(
              `INSERT INTO produto_atributo_opcao (id_produto, id_atributo, valor_produto_atributo_opcao)
               VALUES (?, ?, ?)
               ON DUPLICATE KEY UPDATE valor_produto_atributo_opcao = VALUES(valor_produto_atributo_opcao)`,
              [idProduto, attr.id_atributo, attr.valor.trim()],
            );
          }
        }
      } else {
        produtosProcessados.push({
          id_produto: idProduto,
          nome: item.nome_produto,
          novo: false,
        });
      }

      await conn.query(
        "UPDATE produto SET quantidade_produto = quantidade_produto + ? WHERE id_produto = ?",
        [Number(item.quantidade), idProduto],
      );

      await conn.query(
        `INSERT INTO entrada_estoque_item
                    (id_entrada_estoque, id_produto, quantidade_entrada_estoque_item, custo_unitario_entrada_item)
                 VALUES (?, ?, ?, ?)`,
        [
          idEntrada,
          idProduto,
          Number(item.quantidade),
          Number(item.custo_unitario ?? 0),
        ],
      );
    }

    await conn.commit();

    return res.status(201).json({
      message: "NF-e cadastrada com sucesso",
      id_entrada_estoque: idEntrada,
      produtos: produtosProcessados,
    });
  } catch (error: any) {
    await conn?.rollback();
    console.error("Erro ao cadastrar NF-e:", error);
    return res
      .status(500)
      .json({ error: error?.message ?? "Erro interno ao salvar NF-e" });
  } finally {
    conn?.release();
  }
};

export const editarProduto = async (req: Request, res: Response) => {
  try {
    const { produto } = req.body;
    const { status, message } = await serviceEditarProduto(produto);
    res.status(status).json(message);
  } catch (error) {
    console.error(error);
    return res.status(StatusCode.serverError).json({ error: "Erro interno" });
  }
};

export const deletarProduto = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const resultado = (await db.query(
      `delete from produto where id_produto = ?`,
      [id],
    )) as { affectedRows: number | bigint };

    if (Number(resultado.affectedRows) === 0) {
      return res.status(404).json({ error: "Produto não encontrado" });
    }

    return res.status(200).json({ message: "Produto deletado com sucesso" });
  } catch (error) {
    console.error(error);
  }
};

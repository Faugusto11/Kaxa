import { Request, Response } from "express";
import { getNFe } from "../utils/sefaz.js";
import { parseNFeXmlDireto } from "../utils/xml.js";
import { db } from "../utils/banco.js";
import { ProductModel } from "../models/produtos.js";

export const buscaTodosProdutos = async (req: Request, res: Response) => {
    let conn;
    try {
        conn = await db.getConnection()

        const query = "SELECT * from produto"

        const rows = await conn.query(query);

        res.json({produtos: rows}).status(200)

    } catch (error) {
        console.error(error);
    }finally{
        conn?.release();
    }
};

export const cadastrarProduto = async (req: Request, res: Response) => {
    let conn;

    try {
        const origem_entrada_estoque = req.body.origem_entrada_estoque;

        //Verifica se o tipo de cadastro enviado é manual ou automático
        if (origem_entrada_estoque == "AUTOMATICO") {
            //=======CADASTRO AUTOMÁTICO=======//
            //Puxa o código da nota enviado pela requisição
            const NFeCode = req.body.NFeCode;
            //Consulta a nota e armazena os dados na variável nfeData
            const nfeData = await getNFe(NFeCode);
            //Retorna os dados (é pra fazer cadastrar depois)
            return res.json(nfeData);
        } else {
            const body: { origem_entrada_estoque: string, produtos: ProductModel[] } = req.body;

            console.log(body.produtos)

            if (!Array.isArray(body.produtos) || body.produtos.length === 0) {
                return res.status(400).json({ error: "Informe ao menos um produto" });
            }

            conn = await db.getConnection()

            const query = `insert into produto (
                id_familia,
                id_categoria,
                nome_produto,
                quantidade_produto,
                custo_produto,
                sku_produto,
                gtin_produto,
                ncm_produto,
                cest_produto
            ) values (?, ?, ?, ?, ?, ?, ?, ?, ?)`

            const produtosCriados = [];

            for (const p of body.produtos) {
                if (!p.id_categoria || !p.nome_produto || !p.sku_produto) {
                    return res.status(400).json({
                        error: "Produto manual exige id_categoria, nome_produto e sku_produto",
                    });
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
                const result = await conn.query(query, values);

                produtosCriados.push({
                    id_produto: Number(result.insertId),
                    sku_produto: p.sku_produto,
                });
            }

            return res.status(201).json({
                message: "Produto criado com sucesso",
                produtos: produtosCriados,
            });
        }
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: "Erro interno" });
    } finally {
        conn?.release();
    }
};

// ── Consulta NF-e na Sefaz e retorna os dados sem salvar ──────────────────────
export const consultarNFePorChave = async (req: Request, res: Response) => {
    try {
        const { chave_nfe } = req.body;
        const chaveClean = String(chave_nfe ?? "").replace(/\D/g, "");

        if (chaveClean.length !== 44) {
            return res.status(400).json({ error: "Chave de acesso deve ter exatamente 44 dígitos" });
        }

        const nfeData = await getNFe(chaveClean);
        return res.json(nfeData);
    } catch (error: any) {
        console.error("Erro ao consultar NF-e:", error);
        return res.status(502).json({ error: error?.message ?? "Erro ao consultar NF-e na Sefaz" });
    }
};

// ── Recebe XML da NF-e enviado pelo usuário e retorna dados parseados ─────────
export const uploadXmlNFe = async (req: Request, res: Response) => {
    try {
        const { xml } = req.body;
        if (!xml || typeof xml !== "string") {
            return res.status(400).json({ error: "Envie o conteúdo do XML no campo 'xml'." });
        }
        const nfeData = parseNFeXmlDireto(xml);
        return res.json(nfeData);
    } catch (error: any) {
        console.error("Erro ao processar XML:", error);
        return res.status(422).json({ error: error?.message ?? "Erro ao processar o XML." });
    }
};

// ── Salva NF-e revisada no estoque ────────────────────────────────────────────
export const cadastrarPorNFe = async (req: Request, res: Response) => {
    let conn;
    try {
        const { chave_nfe, fornecedor, data_emissao, itens } = req.body;

        if (!chave_nfe || !fornecedor || !Array.isArray(itens) || itens.length === 0) {
            return res.status(400).json({ error: "Dados da NF-e incompletos" });
        }

        const chaveClean = String(chave_nfe).replace(/\D/g, "");

        conn = await db.getConnection();
        await conn.beginTransaction();

        // Busca a primeira categoria disponível como padrão para produtos novos
        const catRows = await conn.query("SELECT id_categoria FROM categoria ORDER BY id_categoria LIMIT 1") as any[];
        const defaultCategoria: number = catRows[0]?.id_categoria ?? 1;

        // Registra a entrada de estoque
        const entradaResult = await conn.query(
            `INSERT INTO entrada_estoque
                (origem_entrada_estoque, chave_nfe_entrada_estoque, fornecedor_entrada_estoque, data_entrada_estoque, observacao_entrada_estoque)
             VALUES (?, ?, ?, ?, ?)`,
            ["NFE", chaveClean, fornecedor, data_emissao || new Date(), "Importado via NF-e"]
        ) as any;
        const idEntrada = Number(entradaResult.insertId);

        const produtosProcessados: { id_produto: number; nome: string; novo: boolean }[] = [];

        for (const item of itens) {
            let idProduto: number | null = null;

            // Tenta encontrar produto existente pelo GTIN
            if (item.gtin) {
                const prodRows = await conn.query(
                    "SELECT id_produto FROM produto WHERE gtin_produto = ? LIMIT 1",
                    [item.gtin]
                ) as any[];
                if (prodRows.length > 0) {
                    idProduto = Number(prodRows[0].id_produto);
                }
            }

            if (!idProduto) {
                // Cria produto novo com SKU baseado no GTIN ou timestamp
                const sku = item.gtin
                    ? `NFE-${String(item.gtin).substring(0, 13)}`
                    : `NFE-${Date.now()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

                const insResult = await conn.query(
                    `INSERT INTO produto
                        (id_categoria, nome_produto, quantidade_produto, custo_produto, sku_produto, gtin_produto, ncm_produto, cest_produto)
                     VALUES (?, ?, 0, ?, ?, ?, ?, ?)`,
                    [
                        defaultCategoria,
                        item.nome_produto,
                        Number(item.custo_unitario ?? 0),
                        sku,
                        item.gtin ?? null,
                        item.ncm ?? null,
                        item.cest ?? null,
                    ]
                ) as any;
                idProduto = Number(insResult.insertId);
                produtosProcessados.push({ id_produto: idProduto, nome: item.nome_produto, novo: true });
            } else {
                produtosProcessados.push({ id_produto: idProduto, nome: item.nome_produto, novo: false });
            }

            // Incrementa o estoque do produto
            await conn.query(
                "UPDATE produto SET quantidade_produto = quantidade_produto + ? WHERE id_produto = ?",
                [Number(item.quantidade), idProduto]
            );

            // Registra o item da entrada
            await conn.query(
                `INSERT INTO entrada_estoque_item
                    (id_entrada_estoque, id_produto, quantidade_entrada_estoque_item, custo_unitario_entrada_item)
                 VALUES (?, ?, ?, ?)`,
                [idEntrada, idProduto, Number(item.quantidade), Number(item.custo_unitario ?? 0)]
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
        return res.status(500).json({ error: error?.message ?? "Erro interno ao salvar NF-e" });
    } finally {
        conn?.release();
    }
};

export const editarProduto = async (req: Request, res: Response) => {
    try {
        // Logica para editar um produto
    } catch (error) {
        console.error(error);
    }
};

export const deletarProduto = async (req: Request, res: Response) => {
    try {
        // Logica para deletar um produto
    } catch (error) {
        console.error(error);
    }
};

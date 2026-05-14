import { Request, Response } from "express";
import { getNFe } from "../services/sefaz.js";
import { db } from "../services/banco.js";

export interface ProductModel {
    id_produto: number,
    id_familia?: number | null
    id_categoria: number
    nome_produto: string,
    quantidade_produto: number,
    custo_produto: number,
    sku_produto: string,
    gtin_produto: string | undefined,
    ncm_produto: string | undefined,
    cest_produto: string | undefined
}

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
            //=======CADASTRO MANUAL=======//
            //Armazena os dados dos inputs enviados pela requisição em variáveis
            //UMA ALTERNATIVA SERIA USAR JSON DIRETO COM produtosData e enviar isso pra função do service
            const body: { origem_entrada_estoque: string, produtos: ProductModel[] } = req.body;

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

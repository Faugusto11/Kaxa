import { Request, Response } from "express";
import { getNFe } from "../services/sefaz.js";
import { db } from "../services/banco.js";

export interface ProductModel {
    id_produto: number,
    id_familia: number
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
    try {
        const origem_entrada_estoque = req.body.origem_entrada_estoque;
        let message = ""
        let status = 0
        //Verifica se o tipo de cadastro enviado é manual ou automático
        if (origem_entrada_estoque == "AUTOMATICO") {
            //=======CADASTRO AUTOMÁTICO=======//
            //Puxa o código da nota enviado pela requisição
            const NFeCode = req.body.NFeCode;
            //Consulta a nota e armazena os dados na variável nfeData
            const nfeData = await getNFe(NFeCode);
            //Retorna os dados (é pra fazer cadastrar depois)
            res.json(nfeData);
        } else {
            //=======CADASTRO MANUAL=======//
            //Armazena os dados dos inputs enviados pela requisição em variáveis
            //UMA ALTERNATIVA SERIA USAR JSON DIRETO COM produtosData e enviar isso pra função do service
            const body: { origem_entrada_estoque: string, produtos: ProductModel[] } = req.body;

            const conn = await db.getConnection()

            const query = "INSERT INTO produto (nome_produto, quantidade_produto, custo_produto, sku_produto, gtin_produto, ncm_produto, cest_produto) VALUES(?,?,?,?,?,?,?)"

            let result : any

            body.produtos.map(async (p, i) => {
                const values = [p.nome_produto, p.quantidade_produto,p.custo_produto, p.sku_produto, p.gtin_produto, p.ncm_produto, p.cest_produto]
                result = await conn.query(query, values)
            })

            console.log(result)

            message = "Produto criado com sucesso"
            status = 201

            res.json(message).status(status)
        }
    } catch (error) {
        console.error(error);
    }
}

export const editarProduto = async (req: Request, res: Response) => {
    try {
        // Lógica para editar um produto
    } catch (error) {
        console.error(error);
    }
}

export const deletarProduto = async (req: Request, res: Response) => {
    try {
        // Lógica para deletar um produto
    } catch (error) {
        console.error(error);
    }
}
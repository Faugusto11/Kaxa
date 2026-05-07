import { Request, Response } from "express";
import { getNFe } from "../services/sefaz.js";

export const cadastrarProduto = async (req: Request, res: Response) => {
    try {
        const origem_entrada_estoque = req.body.origem_entrada_estoque;

        //Verifica se o tipo de cadastro enviado é manual ou automático
        if(origem_entrada_estoque == "AUTOMATICO"){
            //=======CADASTRO AUTOMÁTICO=======//
            //Puxa o código da nota enviado pela requisição
            const NFeCode = req.body.NFeCode;
            //Consulta a nota e armazena os dados na variável nfeData
            const nfeData = await getNFe(NFeCode);
            //Retorna os dados (é pra fazer cadastrar depois)
            res.json(nfeData);
        }else{
            //=======CADASTRO MANUAL=======//
            //Armazena os dados dos inputs enviados pela requisição em variáveis
            //UMA ALTERNATIVA SERIA USAR JSON DIRETO COM produtosData e enviar isso pra função do service
            const { id_categoria, 
                id_familia, 
                nome_produto, 
                quantidade_produto, 
                custo_produto, 
                sku_produto, 
                gtin_produto, 
                ncm_produto, 
                cest_produto 
            } = req.body;
            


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
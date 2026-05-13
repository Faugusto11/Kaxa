import { Request, Response } from "express";
import { getNFe } from "../services/sefaz.js";
import { TipoOrigemCadastroProduto } from "../models/produtos.js";

const obterTipoOrigemCadastro = (req: Request): TipoOrigemCadastroProduto | null => {
    if (req.path.includes("/criar/manual")) {
        return "MANUAL";
    }

    if (req.path.includes("/criar/nfe")) {
        return "NFE";
    }

    const origem = req.body.tipo_origem || req.body.tipo_origem_entrada_estoque || req.body.origem_entrada_estoque;

    if (origem === "MANUAL" || origem === "NFE") {
        return origem;
    }

    if (origem === "AUTOMATICO") {
        return "NFE";
    }

    return null;
};

export const cadastrarProduto = async (req: Request, res: Response) => {
    try {
        const tipo_origem = obterTipoOrigemCadastro(req);

        if (tipo_origem === "NFE") {
            const NFeCode = req.body.NFeCode || req.body.chave_nfe_entrada_estoque;

            if (!NFeCode) {
                return res.status(400).json({ error: "Chave da NF-e nao informada" });
            }

            const nfeData = await getNFe(NFeCode);

            return res.json({
                tipo_origem,
                origem_entrada_estoque: tipo_origem,
                nfeData,
            });
        }

        if (tipo_origem === "MANUAL") {
            const {
                id_categoria,
                id_familia,
                nome_produto,
                quantidade_produto,
                custo_produto,
                sku_produto,
                gtin_produto,
                ncm_produto,
                cest_produto,
            } = req.body;

            return res.status(201).json({
                message: "Produto manual recebido com sucesso",
                tipo_origem,
                origem_entrada_estoque: tipo_origem,
                produto: {
                    id_categoria,
                    id_familia,
                    nome_produto,
                    quantidade_produto,
                    custo_produto,
                    sku_produto,
                    gtin_produto,
                    ncm_produto,
                    cest_produto,
                },
            });
        }

        return res.status(400).json({ error: "Tipo de origem do cadastro invalido" });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: "Erro interno" });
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

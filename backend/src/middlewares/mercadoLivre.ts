import { NextFunction, Request, Response } from "express";
import { buscarStatusMercadoLivre } from "../services/configuracao.js";

// Porteiro das rotas que só fazem sentido com uma conta do Mercado Livre conectada: criar, editar,
// encerrar ou vincular anúncio, mexer em tabela de medidas, e o Financeiro inteiro — que é uma
// leitura de vendas do ML.
//
// A tela também esconde e desabilita essas ações, mas isso é aviso, não trava: sem esta checagem
// uma chamada direta passaria, e o resultado seria pior do que o erro — publicar com token de outra
// conta, ou tentar publicar sem token nenhum e falhar no meio, deixando registro local órfão.
//
// O código ML_DESCONECTADO viaja no corpo para o front poder reagir sem depender da frase do erro
// (mostrar o aviso de reconectar em vez de um toast vermelho genérico).
export const exigirMercadoLivreConectado = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const status = await buscarStatusMercadoLivre();

        if (status.status !== "conectado") {
            return res.status(409).json({
                error: "Conecte a conta do Mercado Livre em Configurações para usar esta função.",
                codigo: "ML_DESCONECTADO",
            });
        }

        return next();
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: "Erro ao verificar a conexão com o Mercado Livre" });
    }
};

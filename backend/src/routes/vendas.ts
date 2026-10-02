import { Router } from "express";
import { buscar, cancelarManual, editarManual, excluirManual, listar, registrarManual, sincronizar } from "../controllers/vendas.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";
import { exigirMercadoLivreSeJaIntegrado } from "../middlewares/mercadoLivre.js";

// Vendas são pedidos do Mercado Livre: mesma regra do Financeiro, de onde a tela as consulta.
const exigirML = [exigirAutenticacao, exigirMercadoLivreSeJaIntegrado];

const route = Router();

route.get("/", exigirML, listar);
route.post("/sincronizar-ml", exigirML, sincronizar);
route.get("/:id", exigirML, buscar);

// Venda manual (#50): não passa pelo ML, então não exige a conta conectada — só o login. Venda do
// ML recusada no service (403).
route.post("/", exigirAutenticacao, registrarManual);
route.put("/:id", exigirAutenticacao, editarManual);
route.patch("/:id/cancelar", exigirAutenticacao, cancelarManual);
route.delete("/:id", exigirAutenticacao, excluirManual);

export default route;

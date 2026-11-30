import { Router } from "express";
import { buscar, cancelarManual, documentos, editarManual, emitirNota, envios, etiqueta, excluirManual, listar, notaFiscal, registrarManual, sincronizar } from "../controllers/vendas.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";
import { exigirMercadoLivreConectado, exigirMercadoLivreSeJaIntegrado } from "../middlewares/mercadoLivre.js";

// Vendas são pedidos do Mercado Livre: mesma regra do Financeiro, de onde a tela as consulta.
const exigirML = [exigirAutenticacao, exigirMercadoLivreSeJaIntegrado];

const route = Router();

route.get("/", exigirML, listar);
route.post("/sincronizar-ml", exigirML, sincronizar);

// Nota fiscal do Faturador e etiqueta do Mercado Envios (#45), buscadas no ML na hora: exigem a
// conta conectada, não só já ter integrado.
const exigirMLConectado = [exigirAutenticacao, exigirMercadoLivreConectado];
// Antes de "/:id" para o Express não tratar "envios" como id de venda.
route.get("/envios", exigirMLConectado, envios);
route.get("/:id", exigirML, buscar);
route.get("/:id/documentos", exigirMLConectado, documentos);
route.get("/:id/nota-fiscal", exigirMLConectado, notaFiscal);
route.post("/:id/nota-fiscal", exigirMLConectado, emitirNota);
route.get("/:id/etiqueta", exigirMLConectado, etiqueta);

// Venda manual (#50): não passa pelo ML, então não exige a conta conectada — só o login. Venda do
// ML recusada no service (403).
route.post("/", exigirAutenticacao, registrarManual);
route.put("/:id", exigirAutenticacao, editarManual);
route.patch("/:id/cancelar", exigirAutenticacao, cancelarManual);
route.delete("/:id", exigirAutenticacao, excluirManual);

export default route;

import { Router } from "express";
import { compraDetalhe, compras, custos, ignorarCustoAusente, lucro, resumo, vendas } from "../controllers/financeiro.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/resumo", exigirAutenticacao, resumo);
route.get("/vendas", exigirAutenticacao, vendas);
route.get("/lucro", exigirAutenticacao, lucro);
route.get("/custos", exigirAutenticacao, custos);
route.patch("/custos/anuncio-item/:id/ignorar", exigirAutenticacao, ignorarCustoAusente);
route.get("/compras", exigirAutenticacao, compras);
route.get("/compras/:id", exigirAutenticacao, compraDetalhe);

export default route;

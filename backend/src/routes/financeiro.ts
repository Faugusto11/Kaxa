import { Router } from "express";
import { custos, lucro, resumo, vendas } from "../controllers/financeiro.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/resumo", exigirAutenticacao, resumo);
route.get("/vendas", exigirAutenticacao, vendas);
route.get("/lucro", exigirAutenticacao, lucro);
route.get("/custos", exigirAutenticacao, custos);

export default route;

import { Router } from "express";
import { buscar, listar, sincronizar } from "../controllers/vendas.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listar);
route.post("/sincronizar-ml", exigirAutenticacao, sincronizar);
route.get("/:id", exigirAutenticacao, buscar);

export default route;

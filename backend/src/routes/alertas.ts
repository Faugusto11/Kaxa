import { Router } from "express";
import { criar, editar, excluir, listar } from "../controllers/alertas.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listar);
route.post("/", exigirAutenticacao, criar);
route.put("/:id", exigirAutenticacao, editar);
route.delete("/:id", exigirAutenticacao, excluir);

export default route;

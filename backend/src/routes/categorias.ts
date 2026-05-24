import { Router } from "express";
import {
  cadastrarCategoria,
  deletarCategoria,
  editarCategoria,
  buscaTodasCategorias,
} from "../controllers/categorias.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, buscaTodasCategorias);
route.post("/cadastrar", exigirAutenticacao, cadastrarCategoria);
route.put("/editar/:id", exigirAutenticacao, editarCategoria);
route.delete("/deletar/:id", exigirAutenticacao, deletarCategoria);

export default route;

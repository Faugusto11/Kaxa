import { Router } from "express";
import {
  cadastrarCategoria,
  deletarCategoria,
  editarCategoria,
  listarCategorias,
} from "../controllers/categorias.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listarCategorias);
route.post("/cadastrar", exigirAutenticacao, cadastrarCategoria);
route.put("/editar/:id", exigirAutenticacao, editarCategoria);
route.delete("/deletar/:id", exigirAutenticacao, deletarCategoria);

export default route;

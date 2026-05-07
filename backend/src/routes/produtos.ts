import e, { Router } from "express";
import { deletarProduto, editarProduto, cadastrarProduto } from "../controllers/produtos.js";

const route = Router();

route.get("/", (req, res) => {
  //Vai mandar a lista de produtos
});

route.get("/editar/:id", (req, res) => {
  const { id } = req.params;
  //Vai mandar os dados da pagina de editar do produto com base no id
});


route.post("/api/cadastrar", cadastrarProduto);

route.post("/api/editar/:id", editarProduto);

route.post("/api/deletar/:id", deletarProduto);

export default route;
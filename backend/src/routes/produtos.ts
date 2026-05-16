import e, { Router } from "express";
import { deletarProduto, editarProduto, cadastrarProduto, buscaTodosProdutos } from "../controllers/produtos.js";

const route = Router();

route.get("/", buscaTodosProdutos);

route.get("/editar/:id", (req, res) => {
  const { id } = req.params;
  //Vai mandar os dados da pagina de editar do produto com base no id
});


route.post("/cadastrar", cadastrarProduto);

route.post("/criar/nfe", cadastrarProduto);

route.post("/editar/:id", editarProduto);

route.post("/deletar/:id", deletarProduto);

export default route;
import { Router } from "express";
import { deletarProduto, editarProduto, cadastrarProduto, buscaTodosProdutos, cadastrarPorNFe, uploadXmlNFe } from "../controllers/produtos.js";

const route = Router();

route.get("/", buscaTodosProdutos);

route.post("/cadastrar", cadastrarProduto);

// NF-e: processa XML enviado pelo usuário
route.post("/nfe/upload-xml", uploadXmlNFe);

// NF-e: salva a nota revisada no estoque
route.post("/nfe/cadastrar", cadastrarPorNFe);

route.put("/editar/:id", editarProduto);
route.delete("/deletar/:id", deletarProduto);

export default route;

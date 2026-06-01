import { Router } from "express";
import { deletarProduto, editarProduto, cadastrarProduto, buscaTodosProdutos, cadastrarPorNFe, uploadXmlNFe } from "../controllers/produtos.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, buscaTodosProdutos);

route.post("/cadastrar", exigirAutenticacao, cadastrarProduto);

// NF-e: processa XML enviado pelo usuário
route.post("/nfe/upload-xml", exigirAutenticacao, uploadXmlNFe);

// NF-e: salva a nota revisada no estoque
route.post("/nfe/cadastrar", exigirAutenticacao, cadastrarPorNFe);

route.put("/editar/:id", exigirAutenticacao, editarProduto);
route.delete("/deletar/:id", exigirAutenticacao, deletarProduto);

export default route;

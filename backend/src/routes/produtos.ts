import e, { Router } from "express";
import { deletarProduto, editarProduto, cadastrarProduto, buscaTodosProdutos, consultarNFePorChave, cadastrarPorNFe, uploadXmlNFe } from "../controllers/produtos.js";

const route = Router();

route.get("/", buscaTodosProdutos);

route.get("/editar/:id", (req, res) => {
  const { id } = req.params;
  //Vai mandar os dados da pagina de editar do produto com base no id
});


route.post("/cadastrar", cadastrarProduto);

// NF-e: consulta Sefaz sem salvar
route.post("/nfe/consultar", consultarNFePorChave);

// NF-e: processa XML enviado pelo usuário sem chamar a Sefaz
route.post("/nfe/upload-xml", uploadXmlNFe);

// NF-e: salva a nota revisada no estoque
route.post("/nfe/cadastrar", cadastrarPorNFe);

route.post("/criar/nfe", cadastrarProduto);

route.post("/editar/:id", editarProduto);

route.post("/deletar/:id", deletarProduto);

export default route;
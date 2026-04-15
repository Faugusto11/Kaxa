import { Router } from "express";
import { deleteProduct, editProduct, postProduct } from "../controllers/products.js";

const route = Router();

route.get("/", (req, res) => {
  //Vai mandar a lista de produtos
});

route.get("/edit/:id", (req, res) => {
  const { id } = req.params;
  //Vai mandar os dados da pagina de editar do produto com base no id
});


route.post("/api/create", postProduct);

route.post("/api/edit/:id", editProduct);

route.post("/api/delete/:id", deleteProduct);

export default route;
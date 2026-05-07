import { Router } from "express";
import { deletarFamilia, editarFamilia, cadastrarFamilia } from "../controllers/familias.js";

const route = Router();

route.get("/", (req, res) => {
  res.json({ message: "Listagem de famílias" });
});

route.get("/:id", (req, res) => {
  const { id } = req.params;
  res.json({ id, message: "Dados da família" });
});

route.post("/", cadastrarFamilia);

route.put("/:id", editarFamilia);

route.delete("/:id", deletarFamilia);

export default route;

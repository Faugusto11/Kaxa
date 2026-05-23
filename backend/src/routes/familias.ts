import { Router } from "express";
import { deletarFamilia, editarFamilia, cadastrarFamilia, buscaTodasFamilias } from "../controllers/familias.js";

const route = Router();

route.get("/", buscaTodasFamilias);

route.get("/:id", (req, res) => {
  const { id } = req.params;
  res.json({ id, message: "Dados da família" });
});

route.post("/cadastrar", cadastrarFamilia);

route.put("/:id", editarFamilia);

route.delete("/:id", deletarFamilia);

export default route;

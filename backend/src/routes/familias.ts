import { Router } from "express";
import { deletarFamilia, editarFamilia, cadastrarFamilia, buscaTodasFamilias } from "../controllers/familias.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, buscaTodasFamilias);

route.get("/:id", (req, res) => {
  const { id } = req.params;
  res.json({ id, message: "Dados da família" });
});

route.post("/cadastrar", exigirAutenticacao, cadastrarFamilia);

route.put("/:id", exigirAutenticacao, editarFamilia);

route.delete("/:id", exigirAutenticacao, deletarFamilia);

export default route;

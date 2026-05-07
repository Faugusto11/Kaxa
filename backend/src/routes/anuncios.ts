import { Router } from "express"
import { cadastrarAnuncio, editarAnuncio, deletarAnuncio } from "../controllers/anuncios.js"

const route = Router()

// Listar anúncios do ML (Agora retorna JSON para o React)
route.get("/", (req, res) => {
  // TODO: Buscar no banco ou API do ML
  res.json({ message: "Listagem de anúncios (endpoint API)" })
});

// Detalhes para edição
route.get("/:id", (req, res) => {
  const { id } = req.params
  res.json({ id, message: "Dados do anúncio para o React" })
});

// Endpoints de Mutation
route.post("/cadastrar", cadastrarAnuncio);
route.put("/editar/:id", editarAnuncio);
route.delete("/deletar/:id", deletarAnuncio);

export default route
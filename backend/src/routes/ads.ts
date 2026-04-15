import { Router } from "express"
import { postAds, editAds, deleteAds } from "../controllers/ads.js"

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
route.post("/create", postAds);
route.put("/edit/:id", editAds);
route.delete("/delete/:id", deleteAds);

export default route
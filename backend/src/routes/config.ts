import { Router } from "express"
import { saveEnvKeys } from "../controllers/config.js";

const route = Router()

// Listar anúncios do ML (Agora retorna JSON para o React)
route.post("/save", saveEnvKeys);

export default route
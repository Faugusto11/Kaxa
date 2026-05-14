import { Router } from "express"
import { listarConfiguracoes, saveEnvKeys } from "../controllers/config.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router()

route.get("/", exigirAutenticacao, listarConfiguracoes);
route.post("/salvar", exigirAutenticacao, saveEnvKeys);

export default route

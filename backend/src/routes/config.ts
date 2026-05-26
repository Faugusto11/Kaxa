import { Router } from "express";
import { desconectarML, listarConfiguracoes, salvarConfiguracoes } from "../controllers/config.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listarConfiguracoes);
route.post("/salvar", exigirAutenticacao, salvarConfiguracoes);
route.delete("/mercado-livre/desconectar", exigirAutenticacao, desconectarML);

export default route;

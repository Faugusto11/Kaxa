import { Router } from "express";
import { desconectarML, listarConfiguracoes } from "../controllers/config.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listarConfiguracoes);
route.delete("/mercado-livre/desconectar", exigirAutenticacao, desconectarML);

export default route;

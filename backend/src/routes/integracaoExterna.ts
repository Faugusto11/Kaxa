import { Router } from "express";
import { descreverTokenAtual } from "../controllers/tokensIntegracao.js";
import { exigirTokenIntegracao } from "../middlewares/tokenIntegracao.js";

// API para consumo externo (vitrine, cliente de IA via MCP), autenticada só por token de
// integração (#46) — nunca pelo cookie de sessão. As rotas de cada domínio e o documento OpenAPI
// são da #47; cada uma entra aqui com `exigirEscopo(dominio, nivel)`.
const route = Router();

route.use(exigirTokenIntegracao);

route.get("/token", descreverTokenAtual);

export default route;

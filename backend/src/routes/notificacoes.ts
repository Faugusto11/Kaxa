import { Router } from "express";
import { listar, marcarLida, marcarTodas, preferencias, salvarPreferencias, stream } from "../controllers/notificacoes.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listar);
// SSE: a conexão fica aberta e recebe cada notificação nova. Só abre com a sessão (cookie httpOnly).
route.get("/stream", exigirAutenticacao, stream);
route.patch("/lidas", exigirAutenticacao, marcarTodas);
route.patch("/:id/lida", exigirAutenticacao, marcarLida);
route.get("/preferencias", exigirAutenticacao, preferencias);
route.put("/preferencias", exigirAutenticacao, salvarPreferencias);

export default route;

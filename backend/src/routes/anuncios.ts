import { Router } from "express";
import {
    autenticarMercadoLivre,
    buscarAnuncio,
    gerarUrlAutorizacao,
    iniciarLoginMercadoLivre,
    listarAnuncios,
    renovarAutenticacaoMercadoLivre,
} from "../controllers/anuncios.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/autorizacao", exigirAutenticacao, gerarUrlAutorizacao);
route.get("/login", exigirAutenticacao, iniciarLoginMercadoLivre);
route.get("/callback", autenticarMercadoLivre);
route.post("/token", exigirAutenticacao, autenticarMercadoLivre);
route.post("/token/renovar", exigirAutenticacao, renovarAutenticacaoMercadoLivre);
route.get("/", exigirAutenticacao, listarAnuncios);
route.get("/:id", exigirAutenticacao, buscarAnuncio);

export default route;

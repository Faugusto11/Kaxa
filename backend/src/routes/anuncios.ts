import { Router } from "express";
import {
    autenticarMercadoLivre,
    buscarAnuncio,
    gerarUrlAutorizacao,
    iniciarLoginMercadoLivre,
    listarAnuncios,
    renovarAutenticacaoMercadoLivre,
} from "../controllers/anuncios.js";

const route = Router();

route.get("/", listarAnuncios);
route.get("/:id", buscarAnuncio);
route.get("/autorizacao", gerarUrlAutorizacao);
route.get("/login", iniciarLoginMercadoLivre);
route.get("/callback", autenticarMercadoLivre);
route.post("/token", autenticarMercadoLivre);
route.post("/token/renovar", renovarAutenticacaoMercadoLivre);

export default route;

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
route.get("/mercado-livre/autorizacao", gerarUrlAutorizacao);
route.get("/mercado-livre/login", iniciarLoginMercadoLivre);
route.get("/mercado-livre/callback", autenticarMercadoLivre);
route.post("/mercado-livre/token", autenticarMercadoLivre);
route.post("/mercado-livre/token/renovar", renovarAutenticacaoMercadoLivre);
route.get("/:id", buscarAnuncio);

export default route;

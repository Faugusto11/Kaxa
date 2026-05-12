import { Router } from "express";
import {
    autenticarMercadoLivre,
    buscarAnuncio,
    cadastrarAnuncio,
    deletarAnuncio,
    editarAnuncio,
    gerarUrlAutorizacao,
    iniciarLoginMercadoLivre,
    listarAnuncios,
    pausarAnuncio,
    reativarAnuncio,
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
route.post("/cadastrar", cadastrarAnuncio);
route.put("/editar/:id", editarAnuncio);
route.patch("/:id/pausar", pausarAnuncio);
route.patch("/:id/reativar", reativarAnuncio);
route.delete("/deletar/:id", deletarAnuncio);

export default route;

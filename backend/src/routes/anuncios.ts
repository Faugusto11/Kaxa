import { Router } from "express";
import {
    autenticarMercadoLivre,
    buscarAnuncio,
    gerarUrlAutorizacao,
    iniciarLoginMercadoLivre,
    listarAnuncios,
    listarAnunciosML,
    listarVinculosDisponiveis,
    renovarAutenticacaoMercadoLivre,
    sincronizarML,
    vincular,
} from "../controllers/anuncios.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

// OAuth
route.get("/autorizacao", exigirAutenticacao, gerarUrlAutorizacao);
route.get("/login", exigirAutenticacao, iniciarLoginMercadoLivre);
route.get("/callback", autenticarMercadoLivre);
route.post("/token/renovar", exigirAutenticacao, renovarAutenticacaoMercadoLivre);

// Anúncios locais (banco)
route.get("/", exigirAutenticacao, listarAnuncios);
route.get("/vinculos-disponiveis", exigirAutenticacao, listarVinculosDisponiveis);

// Integração ML
route.get("/ml", exigirAutenticacao, listarAnunciosML);
route.post("/sincronizar-ml", exigirAutenticacao, sincronizarML);
route.patch("/:id/vincular", exigirAutenticacao, vincular);
route.get("/:id", exigirAutenticacao, buscarAnuncio);

export default route;

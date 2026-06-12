import { Router, raw } from "express";
import {
    alterarStatus,
    autenticarMercadoLivre,
    buscarAnuncio,
    detalharAnuncio,
    editar,
    enviarImagem,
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

// Edição local + sincronização com o ML
route.post(
    "/imagens",
    exigirAutenticacao,
    raw({ type: ["image/jpeg", "image/png"], limit: "10mb" }),
    enviarImagem,
);
route.get("/:id/detalhe", exigirAutenticacao, detalharAnuncio);
route.put("/:id", exigirAutenticacao, editar);
route.patch("/:id/status", exigirAutenticacao, alterarStatus);

route.get("/:id", exigirAutenticacao, buscarAnuncio);

export default route;

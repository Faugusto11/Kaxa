import { Router, raw } from "express";
import {
    consultarTarifa,
    consultarTarifasLote,
    alterarStatus,
    autenticarMercadoLivre,
    buscarAnuncio,
    criar,
    detalharAnuncio,
    editar,
    enviarImagem,
    excluir,
    gerarUrlAutorizacao,
    iniciarLoginMercadoLivre,
    listarAnuncios,
    listarAnunciosML,
    listarGradesAnuncio,
    listarTabelasMedidas,
    criarTabelaMedidas,
    excluirTabelaMedidas,
    listarVinculosDisponiveis,
    renovarAutenticacaoMercadoLivre,
    sincronizarML,
    sincronizarUm,
    validar,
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
route.post("/", exigirAutenticacao, criar);
// Mesma checagem da criação, sem publicar: usada pela tela antes de avançar para a revisão.
route.post("/validar", exigirAutenticacao, validar);
route.get("/vinculos-disponiveis", exigirAutenticacao, listarVinculosDisponiveis);

// Integração ML
route.get("/ml", exigirAutenticacao, listarAnunciosML);
route.post("/sincronizar-ml", exigirAutenticacao, sincronizarML);
route.post("/:id/sincronizar", exigirAutenticacao, sincronizarUm);
route.patch("/:id/vincular", exigirAutenticacao, vincular);

// Edição local + sincronização com o ML
route.post(
    "/imagens",
    exigirAutenticacao,
    raw({ type: ["image/jpeg", "image/png"], limit: "10mb" }),
    enviarImagem,
);
// Antes de "/:id" para o Express não tratar "tarifa"/"grades" como id de anúncio.
route.get("/tarifa", exigirAutenticacao, consultarTarifa);
route.post("/tarifas", exigirAutenticacao, consultarTarifasLote);
route.get("/grades", exigirAutenticacao, listarGradesAnuncio);
// Tela de tabelas de medidas: lista o que a conta tem no domínio e cria uma nova.
route.get("/tabelas-medidas", exigirAutenticacao, listarTabelasMedidas);
route.post("/tabelas-medidas", exigirAutenticacao, criarTabelaMedidas);
route.delete("/tabelas-medidas/:id", exigirAutenticacao, excluirTabelaMedidas);
route.get("/:id/detalhe", exigirAutenticacao, detalharAnuncio);
route.put("/:id", exigirAutenticacao, editar);
route.patch("/:id/status", exigirAutenticacao, alterarStatus);
route.delete("/:id", exigirAutenticacao, excluir);

route.get("/:id", exigirAutenticacao, buscarAnuncio);

export default route;

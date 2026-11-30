import { Router, raw } from "express";
import {
    adicionarVariacoes,
    modeloLinhaTabelaMedidas,
    acrescentarLinhaTabelaMedidas,
    listarEmUso,
    listarVariacoesDisponiveis,
    consultarDadosFiscais,
    salvarDadosFiscais,
    consultarFrete,
    consultarTarifa,
    consultarTarifasLote,
    alterarStatus,
    autenticarMercadoLivre,
    statusSincronizacaoInicial,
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
import { exigirMercadoLivreConectado } from "../middlewares/mercadoLivre.js";

const route = Router();

// OAuth
route.get("/autorizacao", exigirAutenticacao, gerarUrlAutorizacao);
route.get("/login", exigirAutenticacao, iniciarLoginMercadoLivre);
route.get("/callback", autenticarMercadoLivre);
route.get("/sincronizacao-inicial", exigirAutenticacao, statusSincronizacaoInicial);
route.post("/token/renovar", exigirAutenticacao, renovarAutenticacaoMercadoLivre);

// Anúncios locais (banco). Ler o acervo continua liberado sem conta conectada: é o que permite
// à tela mostrar os anúncios esmaecidos e explicar que falta reconectar.
route.get("/", exigirAutenticacao, listarAnuncios);
route.post("/", exigirAutenticacao, exigirMercadoLivreConectado, criar);
// Mesma checagem da criação, sem publicar: usada pela tela antes de avançar para a revisão.
route.post("/validar", exigirAutenticacao, exigirMercadoLivreConectado, validar);
route.get("/em-uso", exigirAutenticacao, listarEmUso);
route.get("/vinculos-disponiveis", exigirAutenticacao, listarVinculosDisponiveis);

// Integração ML
route.get("/ml", exigirAutenticacao, exigirMercadoLivreConectado, listarAnunciosML);
route.post("/sincronizar-ml", exigirAutenticacao, exigirMercadoLivreConectado, sincronizarML);
route.post("/:id/sincronizar", exigirAutenticacao, exigirMercadoLivreConectado, sincronizarUm);
route.patch("/:id/vincular", exigirAutenticacao, exigirMercadoLivreConectado, vincular);

// Edição local + sincronização com o ML
route.post(
    "/imagens",
    exigirAutenticacao,
    exigirMercadoLivreConectado,
    raw({ type: ["image/jpeg", "image/png"], limit: "10mb" }),
    enviarImagem,
);
// Antes de "/:id" para o Express não tratar "tarifa"/"grades" como id de anúncio.
route.get("/tarifa", exigirAutenticacao, exigirMercadoLivreConectado, consultarTarifa);
route.get("/frete", exigirAutenticacao, exigirMercadoLivreConectado, consultarFrete);
route.post("/tarifas", exigirAutenticacao, exigirMercadoLivreConectado, consultarTarifasLote);
route.get("/grades", exigirAutenticacao, exigirMercadoLivreConectado, listarGradesAnuncio);
// Tela de tabelas de medidas: lista o que a conta tem no domínio e cria uma nova.
route.get("/tabelas-medidas", exigirAutenticacao, exigirMercadoLivreConectado, listarTabelasMedidas);
route.post("/tabelas-medidas", exigirAutenticacao, exigirMercadoLivreConectado, criarTabelaMedidas);
route.get("/tabelas-medidas/:id/modelo-linha", exigirAutenticacao, exigirMercadoLivreConectado, modeloLinhaTabelaMedidas);
route.post("/tabelas-medidas/:id/linhas", exigirAutenticacao, exigirMercadoLivreConectado, acrescentarLinhaTabelaMedidas);
route.delete("/tabelas-medidas/:id", exigirAutenticacao, exigirMercadoLivreConectado, excluirTabelaMedidas);
route.get("/:id/detalhe", exigirAutenticacao, detalharAnuncio);
// Dados fiscais dos produtos do anúncio (#61). Consultar funciona sem a conta conectada (mostra só o
// lado do sistema); salvar manda ao ML na hora, então exige a conta.
route.get("/:id/dados-fiscais", exigirAutenticacao, consultarDadosFiscais);
route.put("/:id/dados-fiscais", exigirAutenticacao, exigirMercadoLivreConectado, salvarDadosFiscais);
route.get("/:id/variacoes-disponiveis", exigirAutenticacao, listarVariacoesDisponiveis);
route.post("/:id/variacoes", exigirAutenticacao, exigirMercadoLivreConectado, adicionarVariacoes);
route.put("/:id", exigirAutenticacao, exigirMercadoLivreConectado, editar);
route.patch("/:id/status", exigirAutenticacao, exigirMercadoLivreConectado, alterarStatus);
route.delete("/:id", exigirAutenticacao, exigirMercadoLivreConectado, excluir);

route.get("/:id", exigirAutenticacao, buscarAnuncio);

export default route;

import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import routerProdutos from "./routes/produtos.js";
import routerFamilias from "./routes/familias.js";
import routerCategorias from "./routes/categorias.js";
import routerAtributos from "./routes/atributos.js";
import routerAnuncios from "./routes/anuncios.js";
import routerVendas from "./routes/vendas.js";
import routerFinancas from "./routes/financeiro.js";
import routerConfiguracoes from "./routes/config.js";
import routerAutenticacao from "./routes/autenticacao.js";
import routerIntegracoesMercadoLivre from "./routes/integracoesMercadoLivre.js";
import routerPromocoes from "./routes/promocoes.js";
import { CAMPANHAS_ATIVAS } from "./models/promocoes.js";
import routerIntegracaoExterna from "./routes/integracaoExterna.js";
import routerAlertas from "./routes/alertas.js";
import routerNotificacoes from "./routes/notificacoes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Commit em execução (DEF-24). Local, o .git é o da raiz do repositório; no contêiner o compose
// monta o .git em /.git, que é o mesmo ../../.git visto de /app/src.
const pastaGit = join(__dirname, "../../.git");
const obterCommit = () => {
  try {
    const head = readFileSync(join(pastaGit, "HEAD"), "utf8").trim();
    if (!head.startsWith("ref: ")) return head.slice(0, 7);
    const ref = head.slice(5);
    try {
      return readFileSync(join(pastaGit, ref), "utf8").trim().slice(0, 7);
    } catch {
      const linha = readFileSync(join(pastaGit, "packed-refs"), "utf8")
        .split("\n")
        .find((l) => l.endsWith(` ${ref}`));
      return linha ? linha.slice(0, 7) : null;
    }
  } catch {
    return null;
  }
};

// Origens aceitas pelo CORS: a URL do frontend configurada no .env, mais a
// variante localhost/127.0.0.1 equivalente — o navegador trata as duas como
// origens diferentes, e cada um acessa de um jeito.
const origensPermitidas = () => {
  const frontendUrl = process.env.FRONTEND_URL || "http://127.0.0.1:5173";
  const origens = new Set<string>();

  try {
    const url = new URL(frontendUrl);
    origens.add(url.origin);

    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      const alternativo = url.hostname === "localhost" ? "127.0.0.1" : "localhost";
      origens.add(`${url.protocol}//${alternativo}${url.port ? `:${url.port}` : ""}`);
    }
  } catch {
    console.warn(`FRONTEND_URL invalida ("${frontendUrl}"), CORS usando o padrao local`);
    origens.add("http://127.0.0.1:5173").add("http://localhost:5173");
  }

  return [...origens];
};

// Sem isto, o tratador padrão do Express devolve a pilha de erro (com os caminhos do servidor) para
// JSON malformado, corpo grande demais ou endereço mal codificado.
const tratarErro: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error?.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) console.error("Erro não tratado:", error);
  res.status(status).json({
    error: status === 500 ? "Erro interno" : status === 413 ? "Dados enviados grandes demais." : "Requisição inválida.",
    codigo: status === 500 ? "ERRO_INTERNO" : "REQUISICAO_INVALIDA",
  });
};

const createApp = () => {
  const app = express();

  // Middlewares
  app.use(
    cors({
      origin: origensPermitidas(),
      credentials: true,
    }),
  ); // Permite acesso do React

  app.use(cookieParser());

  app.use(express.json()); // Body parser para JSON

  // Arquivos de upload servidos publicamente (imagens de anúncios cadastrados localmente)
  app.use("/uploads", express.static(join(__dirname, "../uploads")));

  // API Routes
  app.use("/api/autenticacao", routerAutenticacao);
  app.use("/api/produtos", routerProdutos);
  app.use("/api/categorias", routerCategorias);
  app.use("/api/atributos", routerAtributos);
  app.use("/api/familias", routerFamilias);
  app.use("/api/anuncios", routerAnuncios);
  app.use("/api/vendas", routerVendas);
  app.use("/api/financeiro", routerFinancas);
  app.use("/api/configuracoes", routerConfiguracoes);
  app.use("/api/alertas", routerAlertas);
  app.use("/api/notificacoes", routerNotificacoes);
  app.use("/api/integracoes/mercado-livre", routerIntegracoesMercadoLivre);
  if (CAMPANHAS_ATIVAS) app.use("/api/promocoes", routerPromocoes);
  app.use("/api/integracao/v1", routerIntegracaoExterna);

  // Status Check
  app.get("/api/status", (req, res) => {
    res.json({ status: "ok", message: "Kaxa API is running", commit: obterCommit() });
  });

  app.use(tratarErro); // Depois de todas as rotas

  return app;
};

export default createApp;

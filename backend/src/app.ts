import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import routerProdutos from "./routes/produtos.js";
import routerFamilias from "./routes/familias.js";
import routerCategorias from "./routes/categorias.js";
import routerAtributos from "./routes/atributos.js";
import routerAnuncios from "./routes/anuncios.js";
import routerFinancas from "./routes/financeiro.js";
import routerConfiguracoes from "./routes/config.js";
import routerAutenticacao from "./routes/autenticacao.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const createApp = () => {
  const app = express();

  // Middlewares
  app.use(
    cors({
      origin: "http://localhost:5173",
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
  app.use("/api/financeiro", routerFinancas);
  app.use("/api/configuracoes", routerConfiguracoes);

  // Status Check
  app.get("/api/status", (req, res) => {
    res.json({ status: "ok", message: "Modamym API is running" });
  });

  return app;
};

export default createApp;

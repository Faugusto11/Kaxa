import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import routerProdutos from "./routes/produtos.js";
import routerFamilias from "./routes/familias.js";
import routerAnuncios from "./routes/anuncios.js";
import routerFinancas from "./routes/financeiro.js";
import routerConfiguracoes from "./routes/config.js";
import routerAutenticacao from "./routes/autenticacao.js";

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

  // API Routes
  app.use("/autenticacao", routerAutenticacao);
  app.use("/produtos", routerProdutos);
  app.use("/familias", routerFamilias);
  app.use("/anuncios", routerAnuncios);
  app.use("/financeiro", routerFinancas);
  app.use("/configuracoes", routerConfiguracoes);

  // Status Check
  app.get("/status", (req, res) => {
    res.json({ status: "ok", message: "Modamym API is running" });
  });

  return app;
};

export default createApp;

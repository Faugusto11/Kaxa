import express from "express";
import cors from "cors";
import productRouter from "./routes/produtos.js";
import familyRouter from "./routes/familias.js";
import adsRouter from "./routes/anuncios.js";
import financeRouter from "./routes/financeiro.js";
import configRouter from "./routes/config.js";

const createApp = () => {
    const app = express();

    // Middlewares
    app.use(cors()); // Permite acesso do React
    app.use(express.json()); // Body parser para JSON

    // API Routes
    app.use("/api/produtos", productRouter);
    app.use("/api/families", familyRouter);
    app.use("/api/ads", adsRouter);
    app.use("/api/finances", financeRouter);
    app.use("/api/config", configRouter);

    // Status Check
    app.get("/api/status", (req, res) => {
        res.json({ status: "ok", message: "Modamym API is running" });
    });

    return app;
};

export default createApp;
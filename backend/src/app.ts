import express from "express";
import cors from "cors";
import productRouter from "./routes/products.js";
import familyRouter from "./routes/family.js";
import adsRouter from "./routes/ads.js";
import financeRouter from "./routes/finances.js";
import configRouter from "./routes/config.js";

const createApp = () => {
    const app = express();

    // Middlewares
    app.use(cors()); // Permite acesso do React
    app.use(express.json()); // Body parser para JSON

    // API Routes
    app.use("/api/products", productRouter);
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
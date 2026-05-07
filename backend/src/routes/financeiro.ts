import { Router } from "express";

const route = Router();

route.get("/", (req, res) => {
    res.json({ message: "Endpoint de finanças da API" });
});

export default route;

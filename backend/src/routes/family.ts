import { Router } from "express";
import { deleteFamily, editFamily, postFamily } from "../controllers/family.js";

const route = Router();

route.get("/", (req, res) => {
  res.json({ message: "Listagem de famílias" });
});

route.get("/:id", (req, res) => {
  const { id } = req.params;
  res.json({ id, message: "Dados da família" });
});

route.post("/", postFamily);

route.put("/:id", editFamily);

route.delete("/:id", deleteFamily);

export default route;

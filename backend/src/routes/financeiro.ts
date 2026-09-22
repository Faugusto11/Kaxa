import { Router } from "express";
import { compraDetalhe, compras, custos, ignorarCustoAusente, lucro, resumo, vendas } from "../controllers/financeiro.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";
import { exigirMercadoLivreConectado } from "../middlewares/mercadoLivre.js";

// O Financeiro inteiro é leitura de vendas do Mercado Livre: sem conta conectada, não há de quem
// sejam os números na tela, então a rota nem responde (ver middlewares/mercadoLivre.ts).
const exigirML = [exigirAutenticacao, exigirMercadoLivreConectado];

const route = Router();

route.get("/resumo", exigirML, resumo);
route.get("/vendas", exigirML, vendas);
route.get("/lucro", exigirML, lucro);
route.get("/custos", exigirML, custos);
route.patch("/custos/anuncio-item/:id/ignorar", exigirML, ignorarCustoAusente);
route.get("/compras", exigirML, compras);
route.get("/compras/:id", exigirML, compraDetalhe);

export default route;

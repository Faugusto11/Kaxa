import { Router } from "express";
import { aderir, criarDesconto, listar, listarItensAnuncio, removerDesconto, sair } from "../controllers/promocoes.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";
import { exigirMercadoLivreConectado } from "../middlewares/mercadoLivre.js";

// Campanhas e promoções do Mercado Livre (#51). Tudo exige a conta conectada: até a listagem
// consulta as campanhas ao vivo no ML.
const route = Router();

route.use(exigirAutenticacao, exigirMercadoLivreConectado);

route.get("/", listar);
route.get("/anuncios/:id", listarItensAnuncio);
// Desconto próprio do vendedor (PRICE_DISCOUNT) em um item do ML.
route.post("/itens/:codigoItem/desconto", criarDesconto);
route.delete("/itens/:codigoItem/desconto", removerDesconto);
// Adesão a campanha do ML; o tipo da campanha vai no corpo (POST) ou na query (DELETE).
route.post("/itens/:codigoItem/campanhas/:codigoCampanha", aderir);
route.delete("/itens/:codigoItem/campanhas/:codigoCampanha", sair);

export default route;

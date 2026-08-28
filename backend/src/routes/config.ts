import { Router } from "express";
import {
    desconectarML,
    listarConfiguracoes,
    listarCredenciaisML,
    atualizarCredenciaisML,
    atualizarModoHomologacaoML,
    alterarSenha,
} from "../controllers/config.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

route.get("/", exigirAutenticacao, listarConfiguracoes);
route.put("/senha", exigirAutenticacao, alterarSenha);
route.delete("/mercado-livre/desconectar", exigirAutenticacao, desconectarML);
route.get("/mercado-livre/credenciais", exigirAutenticacao, listarCredenciaisML);
route.put("/mercado-livre/credenciais", exigirAutenticacao, atualizarCredenciaisML);
route.put("/mercado-livre/homologacao", exigirAutenticacao, atualizarModoHomologacaoML);

export default route;

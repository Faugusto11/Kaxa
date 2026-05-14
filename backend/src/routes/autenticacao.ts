import { Router } from "express";
import {
    alterarSenhaUsuario,
    loginUsuario,
    logout,
    recuperarSenhaUsuario,
    validarSessaoUsuario,
} from "../controllers/autenticacao.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";

const route = Router();

//Roteamento para usar o controller e recuperar senha
route.post("/recuperar-senha", recuperarSenhaUsuario);

//Roteamento pra logar e criar token de autenticação
route.post("/login", loginUsuario);

//Rota para troca de senha do admin unico
route.post("/alterar-senha", exigirAutenticacao, alterarSenhaUsuario);

//Rota que valida token atual
route.get("/sessao", exigirAutenticacao, validarSessaoUsuario);

//Rota que limpa a sessão do usuário
route.post("/logout", exigirAutenticacao, logout);


export default route;

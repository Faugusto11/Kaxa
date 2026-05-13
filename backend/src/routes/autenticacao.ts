import e, { Router } from "express";

const route = Router();

//Roteamento para usar o controller e recuperar senha
route.post("/recuperar-senha", (req, res) => {

});

//Roteamento pra logar e criar token de autenticação
route.post("/login", (req, res) => {

});

//Rota que limpa a sessão do usuário
route.post("/logout", (req, res) => {

});


export default route;
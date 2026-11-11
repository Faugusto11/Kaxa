import { Router } from "express";
import {
    desconectarML,
    listarConfiguracoes,
    listarCredenciaisML,
    atualizarCredenciaisML,
    atualizarModoHomologacaoML,
    alterarSenha,
    apagarDadosML,
    buscarUrlNotificacoesML,
    buscarContaML,
} from "../controllers/config.js";
import { exigirAutenticacao } from "../middlewares/autenticacao.js";
import { criar as criarTokenIntegracao, excluir as excluirTokenIntegracao, listar as listarTokensIntegracao, revogar as revogarTokenIntegracao, uso as usoTokenIntegracao } from "../controllers/tokensIntegracao.js";

const route = Router();

route.get("/", exigirAutenticacao, listarConfiguracoes);
route.put("/senha", exigirAutenticacao, alterarSenha);
route.delete("/mercado-livre/desconectar", exigirAutenticacao, desconectarML);
// Destrutivo: apaga anúncios, vendas e auditoria vindos do ML. Cobra a senha do admin no corpo.
route.post("/mercado-livre/apagar-dados", exigirAutenticacao, apagarDadosML);
route.get("/mercado-livre/credenciais", exigirAutenticacao, listarCredenciaisML);
route.put("/mercado-livre/credenciais", exigirAutenticacao, atualizarCredenciaisML);
route.put("/mercado-livre/homologacao", exigirAutenticacao, atualizarModoHomologacaoML);
route.get("/mercado-livre/notificacoes", exigirAutenticacao, buscarUrlNotificacoesML);
route.get("/mercado-livre/conta", exigirAutenticacao, buscarContaML);

// Tokens de integração externa (#46): conexões de saída, o sistema concedendo acesso a algo de fora.
route.get("/tokens-integracao", exigirAutenticacao, listarTokensIntegracao);
route.post("/tokens-integracao", exigirAutenticacao, criarTokenIntegracao);
route.patch("/tokens-integracao/:id/revogar", exigirAutenticacao, revogarTokenIntegracao);
route.delete("/tokens-integracao/:id", exigirAutenticacao, excluirTokenIntegracao);
route.get("/tokens-integracao/:id/uso", exigirAutenticacao, usoTokenIntegracao);

export default route;

export type ConfiguracaoSistema = {
    id_configuracao_sistema: number;
    admin_senha_configuracao_sistema: string;
    codigo_recuperacao_configuracao_sistema: string | null;
    client_id_ml_configuracao_sistema: string | null;
    client_secret_ml_configuracao_sistema: string | null;
    redirect_uri_ml_configuracao_sistema: string | null;
    modo_homologacao_ml_configuracao_sistema: boolean | number;
    segredo_webhook_ml_configuracao_sistema: string | null;
    webhook_ml_confirmado_em_configuracao_sistema: Date | string | null;
};

// Para o admin cadastrar no painel do ML. O segredo vai inteiro na URL: é o próprio endereço que o
// ML precisa conhecer, então mostrá-lo a quem já está logado não expõe nada a mais.
//
// situacao compara a URL com o que está cadastrado no app do ML (GET /applications/{id}):
// "configurada" bate; "divergente" o app aponta para outro endereço (ou nenhum); "nao_verificada"
// não deu para consultar (conta desconectada ou erro da API). url é null enquanto as credenciais do
// app não foram salvas — o segredo só é gerado depois delas.
export type UrlNotificacoesML = {
    url: string | null;
    situacao: "configurada" | "divergente" | "nao_verificada";
    urlCadastradaNoApp: string | null;
    topicosFaltando: string[];
};

// Nunca devolve segredo ao frontend: só informa se ele já está cadastrado.
export type CredenciaisMLPublicas = {
    clientId: string | null;
    clientSecretConfigurado: boolean;
    redirectUri: string | null;
};

export type StatusMercadoLivre = {
    status: "desconectado" | "conectado" | "erro";
    idUsuario: number | null;
    dataExpiracao: Date | string | null;
    // Se a conta já esteve conectada alguma vez. Separa "ainda não integrou" (instalação nova, que
    // o onboarding atende) de "integrou e agora está fora do ar" — só o segundo caso é problema, e
    // só nele a tela avisa e bloqueia.
    jaIntegrado: boolean;
};

export type ConfiguracaoPublicaSistema = {
    mercadoLivre: StatusMercadoLivre;
    modoHomologacaoML: boolean;
};

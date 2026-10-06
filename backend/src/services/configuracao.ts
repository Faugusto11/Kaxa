import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import {
    ConfiguracaoSistema,
    ConfiguracaoPublicaSistema,
    StatusMercadoLivre,
    CredenciaisMLPublicas,
    UrlNotificacoesML,
} from "../models/configuracao.js";
import { ConfiguracaoMercadoLivre } from "../models/mercadoLivre.js";
import { db } from "../utils/banco.js";
import { criptografarTexto, descriptografarTexto } from "../utils/criptografia.js";
import { buscarAplicacaoMercadoLivre, buscarUsuarioMercadoLivre, obterTokenAcessoMercadoLivre } from "../utils/mercadoLivre.js";

const idConfiguracaoSistema = 1;

const gerarCodigoRecuperacao = () => {
    const partes = randomBytes(15).toString("hex").toUpperCase().match(/.{1,5}/g) || [];
    return `MODAMYM-${partes.join("-")}`;
};

const buscarConfiguracaoExistente = async () => {
    const linhas = (await db.query(
        `select
            id_configuracao_sistema,
            admin_senha_configuracao_sistema,
            codigo_recuperacao_configuracao_sistema,
            client_id_ml_configuracao_sistema,
            client_secret_ml_configuracao_sistema,
            redirect_uri_ml_configuracao_sistema,
            modo_homologacao_ml_configuracao_sistema,
            segredo_webhook_ml_configuracao_sistema,
            webhook_ml_confirmado_em_configuracao_sistema
        from configuracao_sistema
        where id_configuracao_sistema = ?`,
        [idConfiguracaoSistema],
    )) as ConfiguracaoSistema[];

    return linhas[0] || null;
};

export const garantirConfiguracaoSistema = async () => {
    const configuracao = await buscarConfiguracaoExistente();

    if (configuracao) {
        return {
            configuracao,
            codigoRecuperacaoInicial: null,
            criadaAgora: false,
        };
    }

    const senhaPadraoInicial = "admin";
    const senhaHash = await argon2.hash(senhaPadraoInicial);
    const codigoRecuperacaoInicial = gerarCodigoRecuperacao();
    const recoveryHash = await argon2.hash(codigoRecuperacaoInicial);

    // "insert ignore": dois primeiros acessos simultâneos numa instalação nova chegam aqui juntos;
    // o segundo não pode estourar na chave primária (#57). Quem perdeu a corrida relê a linha do
    // outro e não devolve código de recuperação, porque o código que vale é o que foi gravado.
    const resultado = await db.query(
        `insert ignore into configuracao_sistema (
            id_configuracao_sistema,
            admin_senha_configuracao_sistema,
            codigo_recuperacao_configuracao_sistema
        ) values (?, ?, ?)`,
        [idConfiguracaoSistema, senhaHash, recoveryHash],
    );

    const configuracaoCriada = await buscarConfiguracaoExistente();

    if (!configuracaoCriada) {
        throw new Error("Nao foi possivel criar configuracao inicial do sistema");
    }

    const criadaAgora = Number(resultado.affectedRows) > 0;
    return {
        configuracao: configuracaoCriada,
        codigoRecuperacaoInicial: criadaAgora ? codigoRecuperacaoInicial : null,
        criadaAgora,
    };
};

export const buscarConfiguracaoSistema = async () => {
    const { configuracao } = await garantirConfiguracaoSistema();
    return configuracao;
};

export const buscarStatusMercadoLivre = async (): Promise<StatusMercadoLivre> => {
    const linhas = (await db.query(
        `select
            id_usuario_token_mercado_livre,
            data_expiracao_token_mercado_livre,
            status_token_mercado_livre
        from token_mercado_livre
        where id_token_mercado_livre = 1`,
    )) as Pick<ConfiguracaoMercadoLivre, "id_usuario_token_mercado_livre" | "data_expiracao_token_mercado_livre" | "status_token_mercado_livre">[];

    const linha = linhas[0];

    // Sem linha de token o acervo ainda tem a palavra final: uma base que já sincronizou anúncios
    // e depois teve o registro de token apagado continua sendo uma integração perdida, não uma
    // instalação nova.
    if (!linha) {
        return {
            status: "desconectado",
            idUsuario: null,
            dataExpiracao: null,
            jaIntegrado: await houveIntegracaoMercadoLivre(null),
        };
    }

    return {
        status: linha.status_token_mercado_livre,
        idUsuario: linha.id_usuario_token_mercado_livre,
        dataExpiracao: linha.data_expiracao_token_mercado_livre,
        jaIntegrado: await houveIntegracaoMercadoLivre(linha.id_usuario_token_mercado_livre),
    };
};

// Desconectar limpa os tokens mas preserva o id do usuário do ML, então ele sozinho já denuncia uma
// integração passada. O acervo entra como segunda evidência: anúncio ou venda no banco só chega
// aqui vindo do ML, e cobre o caso de o registro de token ter sido zerado à mão.
const houveIntegracaoMercadoLivre = async (idUsuario: number | null): Promise<boolean> => {
    if (idUsuario !== null) return true;

    const linhas = (await db.query(
        `select
            exists(select 1 from anuncio limit 1) as tem_anuncio,
            exists(select 1 from venda limit 1) as tem_venda`,
    )) as { tem_anuncio: number; tem_venda: number }[];

    return !!linhas[0]?.tem_anuncio || !!linhas[0]?.tem_venda;
};

// Quem está conectado, lido ao vivo do ML (GET /users/me) — prova na tela de Configurações de qual
// conta o sistema está usando, já que o banco guarda só o id. Fora do GET /api/configuracoes de
// propósito: aquele é consultado a cada tela, e este faz uma chamada ao ML.
export const buscarContaMercadoLivreConectada = async () => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const usuario = (await buscarUsuarioMercadoLivre(accessToken)) as {
        id: number;
        nickname?: string;
        first_name?: string;
        last_name?: string;
        email?: string;
        permalink?: string;
        registration_date?: string;
        tags?: string[];
    };
    const nome = [usuario.first_name, usuario.last_name].filter(Boolean).join(" ").trim();
    return {
        id: usuario.id,
        apelido: usuario.nickname ?? null,
        nome: nome || null,
        email: usuario.email ?? null,
        perfil: usuario.permalink ?? null,
        desde: usuario.registration_date ?? null,
        conta_teste: (usuario.tags ?? []).includes("test_user"),
    };
};

export const obterConfiguracaoPublicaSistema = async (): Promise<ConfiguracaoPublicaSistema> => {
    const statusML = await buscarStatusMercadoLivre();
    return { mercadoLivre: statusML, modoHomologacaoML: await obterModoHomologacaoML() };
};

// Modo homologação: criar anúncio só valida no ML (POST /items/validate) e não publica nada.
// Fica no banco, e não em variável de ambiente, para poder ser ligado pela tela de Configurações
// sem reiniciar o container — quem liga é quem vai testar, não quem tem acesso ao servidor.
export const obterModoHomologacaoML = async (): Promise<boolean> => {
    const configuracao = await buscarConfiguracaoSistema();
    return !!configuracao.modo_homologacao_ml_configuracao_sistema;
};

export const salvarModoHomologacaoML = async (ativo: boolean) => {
    await db.query(
        `update configuracao_sistema set modo_homologacao_ml_configuracao_sistema = ?
         where id_configuracao_sistema = ?`,
        [ativo, idConfiguracaoSistema],
    );
};

const CAMINHO_NOTIFICACOES_ML = "/api/integracoes/mercado-livre/eventos";

// Tópicos que o sistema processa (ver TOPICOS_PROCESSADOS em services/integracoesMercadoLivre.ts).
// Os que não estiverem marcados no app nunca chegam.
const TOPICOS_NOTIFICACOES_ML = ["orders_v2", "items", "items_prices", "payments"];

const montarUrlNotificacoesML = (segredo: string) => {
    // FRONTEND_URL é o endereço público do sistema (o mesmo que serve de base ao redirect do OAuth),
    // e o nginx do frontend repassa /api ao backend — então é por ele que o ML chega.
    const base = (process.env.FRONTEND_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
    return `${base}${CAMINHO_NOTIFICACOES_ML}/${segredo}`;
};

const normalizarUrl = (url: string) => url.trim().replace(/\/+$/, "");

export const confirmarUrlNotificacoesML = async () => {
    await db.query(
        `update configuracao_sistema set webhook_ml_confirmado_em_configuracao_sistema = now()
         where id_configuracao_sistema = ? and webhook_ml_confirmado_em_configuracao_sistema is null`,
        [idConfiguracaoSistema],
    );
};

// A URL de notificações é sempre a protegida (#49): o segredo é gerado sozinho na primeira consulta
// depois de salvas as credenciais do app, e daí em diante não muda. Em seguida confere no ML se o
// app aponta para ela — e, batendo, confirma, o que encerra o período em que /eventos sem segredo
// ainda era aceito.
export const obterUrlNotificacoesML = async (): Promise<UrlNotificacoesML> => {
    const configuracao = await buscarConfiguracaoSistema();
    const idAplicacao = configuracao.client_id_ml_configuracao_sistema;

    if (!idAplicacao) {
        return { url: null, situacao: "nao_verificada", urlCadastradaNoApp: null, topicosFaltando: [] };
    }

    let segredo = configuracao.segredo_webhook_ml_configuracao_sistema;
    if (!segredo) {
        // "is null" no WHERE: duas telas abertas ao mesmo tempo não geram dois segredos diferentes.
        await db.query(
            `update configuracao_sistema set segredo_webhook_ml_configuracao_sistema = ?
             where id_configuracao_sistema = ? and segredo_webhook_ml_configuracao_sistema is null`,
            [randomBytes(24).toString("base64url"), idConfiguracaoSistema],
        );
        segredo = (await buscarConfiguracaoSistema()).segredo_webhook_ml_configuracao_sistema!;
    }

    const url = montarUrlNotificacoesML(segredo);

    let aplicacao;
    try {
        aplicacao = await buscarAplicacaoMercadoLivre(await obterTokenAcessoMercadoLivre(), idAplicacao);
    } catch (erro) {
        // Só o dono do app consegue ler GET /applications/{id} (com outra conta conectada — ex.: um
        // usuário de teste — o ML responde 403 caller_not_user). Uma notificação já recebida no
        // caminho protegido é prova suficiente de que o app aponta para cá.
        console.warn("Não foi possível consultar o app no Mercado Livre:", (erro as { message?: string })?.message ?? erro);
        const confirmada = !!configuracao.webhook_ml_confirmado_em_configuracao_sistema;
        return { url, situacao: confirmada ? "configurada" : "nao_verificada", urlCadastradaNoApp: null, topicosFaltando: [] };
    }

    const urlCadastradaNoApp = aplicacao.notifications_callback_url || null;
    const topicos = aplicacao.notifications_topics ?? [];
    const topicosFaltando = TOPICOS_NOTIFICACOES_ML.filter((t) => !topicos.includes(t));
    const configurada = !!urlCadastradaNoApp && normalizarUrl(urlCadastradaNoApp) === normalizarUrl(url);

    if (configurada) await confirmarUrlNotificacoesML();

    return {
        url,
        situacao: configurada ? "configurada" : "divergente",
        urlCadastradaNoApp,
        topicosFaltando,
    };
};

export const desconectarMercadoLivre = async () => {
    await db.query(
        `update token_mercado_livre set
            access_key_token_mercado_livre = null,
            refresh_key_token_mercado_livre = null,
            data_expiracao_token_mercado_livre = null,
            status_token_mercado_livre = 'desconectado'
        where id_token_mercado_livre = 1`,
    );
};

export const obterCredenciaisMLPublicas = async (): Promise<CredenciaisMLPublicas> => {
    const configuracao = await buscarConfiguracaoSistema();

    return {
        clientId: configuracao.client_id_ml_configuracao_sistema,
        clientSecretConfigurado: !!configuracao.client_secret_ml_configuracao_sistema,
        redirectUri: configuracao.redirect_uri_ml_configuracao_sistema,
    };
};

// clientSecret vazio mantém o secret já gravado — a tela nunca reexibe o valor atual.
export const salvarCredenciaisML = async (
    clientId: string,
    clientSecret: string | null,
    redirectUri: string | null,
) => {
    const secretCriptografado = clientSecret ? criptografarTexto(clientSecret) : null;

    await db.query(
        `update configuracao_sistema set
             client_id_ml_configuracao_sistema = ?,
             client_secret_ml_configuracao_sistema = coalesce(?, client_secret_ml_configuracao_sistema),
             redirect_uri_ml_configuracao_sistema = ?
         where id_configuracao_sistema = ?`,
        [clientId, secretCriptografado, redirectUri, idConfiguracaoSistema],
    );
};


export const recuperarSenhaAdmin = async (codigoRecuperacao: string, novaSenha: string) => {
    const configuracao = await buscarConfiguracaoSistema();

    if (!configuracao.codigo_recuperacao_configuracao_sistema) {
        throw { status: 400, message: "Codigo de recuperacao ainda nao configurado" };
    }

    const codigoValido = await argon2.verify(
        configuracao.codigo_recuperacao_configuracao_sistema,
        codigoRecuperacao,
    );

    if (!codigoValido) {
        throw { status: 401, message: "Codigo de recuperacao invalido" };
    }

    const novoHash = await argon2.hash(novaSenha);
    const novoCodigoRecuperacao = gerarCodigoRecuperacao();
    const novoRecoveryHash = await argon2.hash(novoCodigoRecuperacao);

    await db.query(
        `update configuracao_sistema set
            admin_senha_configuracao_sistema = ?,
            codigo_recuperacao_configuracao_sistema = ?
        where id_configuracao_sistema = ?`,
        [novoHash, novoRecoveryHash, idConfiguracaoSistema],
    );

    return {
        message: "Senha recuperada com sucesso",
        codigoRecuperacao: novoCodigoRecuperacao,
    };
};

export const alterarSenhaComVerificacao = async (senhaAtual: string, novaSenha: string) => {
    const configuracao = await buscarConfiguracaoExistente();

    if (!configuracao) {
        throw { status: 500, message: "Configuração do sistema não encontrada" };
    }

    const senhaValida = await argon2.verify(
        configuracao.admin_senha_configuracao_sistema,
        senhaAtual,
    );

    if (!senhaValida) {
        throw { status: 401, message: "Senha atual incorreta" };
    }

    const novoHash = await argon2.hash(novaSenha);
    const novoCodigoRecuperacao = gerarCodigoRecuperacao();
    const novoRecoveryHash = await argon2.hash(novoCodigoRecuperacao);

    await db.query(
        `update configuracao_sistema set
            admin_senha_configuracao_sistema = ?,
            codigo_recuperacao_configuracao_sistema = ?
        where id_configuracao_sistema = ?`,
        [novoHash, novoRecoveryHash, idConfiguracaoSistema],
    );

    // Toda troca de senha gera um novo código de recuperação. O texto puro só existe aqui;
    // no banco guardamos apenas o hash argon2. O código anterior é invalidado.
    return { codigoRecuperacao: novoCodigoRecuperacao };
};


// Apaga tudo que veio do Mercado Livre: anúncios (e seus itens, imagens e preferências de tabela
// de medidas), vendas e a auditoria de webhooks, devolvendo o sistema ao estado de quem nunca
// integrou. É a saída para quem desconectou de vez, ou conectou a conta errada e não quer conviver
// com um acervo que não é seu.
//
// O que NÃO sai: produto, família, categoria, atributo e entrada de estoque. São cadastro próprio
// do sistema — a NF-e de compra não tem nada a ver com o ML, e apagar categoria/atributo derrubaria
// os produtos junto.
//
// A baixa de estoque das vendas apagadas NÃO é revertida: o estoque atual é o que existe na
// prateleira, e ressuscitar unidades já vendidas criaria estoque que não existe. Quem chama avisa.
export const apagarDadosMercadoLivre = async () => {
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();

        // Ordem ditada pelas FKs: venda_item aponta para anuncio_item com "on delete restrict",
        // então as vendas saem antes dos anúncios. imagem e anuncio_item saem em cascata.
        const vendasItens = await conexao.query(`delete from venda_item`);
        const vendas = await conexao.query(`delete from venda`);
        const anuncios = await conexao.query(`delete from anuncio`);
        await conexao.query(`delete from grade_preferida_ml`);
        const notificacoes = await conexao.query(`delete from notificacao_mercado_livre`);

        // Zera também o id do usuário: é ele que marca "esta instalação já integrou" (ver
        // buscarStatusMercadoLivre). Sem isso o sistema seguiria avisando sobre um acervo que
        // acabou de ser apagado.
        await conexao.query(
            `update token_mercado_livre set
                id_usuario_token_mercado_livre = null,
                access_key_token_mercado_livre = null,
                refresh_key_token_mercado_livre = null,
                data_expiracao_token_mercado_livre = null,
                status_token_mercado_livre = 'desconectado'
            where id_token_mercado_livre = 1`,
        );

        await conexao.commit();

        return {
            anuncios: Number(anuncios.affectedRows ?? 0),
            vendas: Number(vendas.affectedRows ?? 0),
            itensVendidos: Number(vendasItens.affectedRows ?? 0),
            notificacoes: Number(notificacoes.affectedRows ?? 0),
        };
    } catch (error) {
        await conexao.rollback();
        throw error;
    } finally {
        await conexao.release();
    }
};

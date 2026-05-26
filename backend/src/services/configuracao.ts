import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { ConfiguracaoSistema, DadosConfiguracaoSistema, ConfiguracaoPublicaSistema, StatusMercadoLivre } from "../models/configuracao.js";
import { ConfiguracaoMercadoLivre } from "../models/mercadoLivre.js";
import { db } from "../utils/banco.js";
import { criptografarTexto, descriptografarTexto } from "../utils/criptografia.js";

const idConfiguracaoSistema = 1;

const normalizarTextoVazio = (valor?: string | null) => {
    if (valor === undefined) {
        return undefined;
    }

    const texto = valor?.trim();
    return texto ? texto : null;
};

const normalizarCnpj = (cnpj?: string | null) => {
    const texto = normalizarTextoVazio(cnpj);

    if (texto === undefined || texto === null) {
        return texto;
    }

    const cnpjLimpo = texto.replace(/\D/g, "");

    if (cnpjLimpo.length !== 14) {
        throw { status: 400, message: "CNPJ deve conter 14 digitos" };
    }

    return cnpjLimpo;
};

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
            cnpj_configuracao_sistema,
            caminho_certificado_configuracao_sistema,
            senha_certificado_configuracao_sistema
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

    await db.query(
        `insert into configuracao_sistema (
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

    return {
        configuracao: configuracaoCriada,
        codigoRecuperacaoInicial,
        criadaAgora: true,
    };
};

export const buscarConfiguracaoSistema = async () => {
    const { configuracao } = await garantirConfiguracaoSistema();
    return configuracao;
};

const buscarStatusMercadoLivre = async (): Promise<StatusMercadoLivre> => {
    const linhas = (await db.query(
        `select
            id_usuario_token_mercado_livre,
            data_expiracao_token_mercado_livre,
            status_token_mercado_livre
        from token_mercado_livre
        where id_token_mercado_livre = 1`,
    )) as Pick<ConfiguracaoMercadoLivre, "id_usuario_token_mercado_livre" | "data_expiracao_token_mercado_livre" | "status_token_mercado_livre">[];

    const linha = linhas[0];

    if (!linha) {
        return { status: "desconectado", idUsuario: null, dataExpiracao: null };
    }

    return {
        status: linha.status_token_mercado_livre,
        idUsuario: linha.id_usuario_token_mercado_livre,
        dataExpiracao: linha.data_expiracao_token_mercado_livre,
    };
};

export const obterConfiguracaoPublicaSistema = async (): Promise<ConfiguracaoPublicaSistema> => {
    const [configuracao, statusML] = await Promise.all([
        buscarConfiguracaoSistema(),
        buscarStatusMercadoLivre(),
    ]);

    return {
        cnpj: configuracao.cnpj_configuracao_sistema,
        caminhoCertificado: configuracao.caminho_certificado_configuracao_sistema,
        senhaCertificadoConfigurada: Boolean(configuracao.senha_certificado_configuracao_sistema),
        mercadoLivre: statusML,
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

export const atualizarConfiguracaoSistema = async (dados: DadosConfiguracaoSistema) => {
    const configuracaoAtual = await buscarConfiguracaoSistema();
    const cnpj = normalizarCnpj(dados.cnpj);
    const caminhoCertificado = normalizarTextoVazio(dados.caminhoCertificado);
    const senhaCertificado = normalizarTextoVazio(dados.senhaCertificado);
    const senhaCertificadoCriptografada = senhaCertificado
        ? criptografarTexto(senhaCertificado)
        : configuracaoAtual.senha_certificado_configuracao_sistema;

    await db.query(
        `update configuracao_sistema set
            cnpj_configuracao_sistema = ?,
            caminho_certificado_configuracao_sistema = ?,
            senha_certificado_configuracao_sistema = ?
        where id_configuracao_sistema = ?`,
        [
            cnpj === undefined ? configuracaoAtual.cnpj_configuracao_sistema : cnpj,
            caminhoCertificado === undefined
                ? configuracaoAtual.caminho_certificado_configuracao_sistema
                : caminhoCertificado,
            senhaCertificadoCriptografada,
            idConfiguracaoSistema,
        ],
    );

    return obterConfiguracaoPublicaSistema();
};

export const alterarSenhaAdmin = async (novaSenha: string) => {
    let message = ""
    let status = 0
    try {
        const hashNovaSenha = await argon2.hash(novaSenha);
        const codigoRecuperacao = gerarCodigoRecuperacao();
        const hashCodigoRecuperacao = await argon2.hash(codigoRecuperacao);

        await db.query(
            `update configuracao_sistema set
            admin_senha_configuracao_sistema = ?,
            codigo_recuperacao_configuracao_sistema = ?
        where id_configuracao_sistema = ?`,
            [hashNovaSenha, hashCodigoRecuperacao, idConfiguracaoSistema],
        );

        message = "Senha alterada com sucesso"
        status = 200

        return {
            status,
            message,
            codigoRecuperacao,
        };
    } catch (error) {
        console.log(error)
        throw error
    }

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

export const obterSenhaCertificado = async () => {
    const configuracao = await buscarConfiguracaoSistema();
    const senhaCriptografada = configuracao.senha_certificado_configuracao_sistema;

    if (!senhaCriptografada) {
        return "";
    }

    return descriptografarTexto(senhaCriptografada);
};

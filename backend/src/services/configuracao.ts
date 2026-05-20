import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { ConfiguracaoSistema, DadosConfiguracaoSistema } from "../models/configuracao.js";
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

export const obterConfiguracaoPublicaSistema = async () => {
    const configuracao = await buscarConfiguracaoSistema();

    return {
        recoveryConfigurado: Boolean(configuracao.codigo_recuperacao_configuracao_sistema),
        cnpj: configuracao.cnpj_configuracao_sistema,
        caminhoCertificado: configuracao.caminho_certificado_configuracao_sistema,
        senhaCertificadoConfigurada: Boolean(configuracao.senha_certificado_configuracao_sistema),
    };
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

export const alterarSenhaAdmin = async (senhaAtual: string, novaSenha: string) => {
    const configuracao = await buscarConfiguracaoSistema();
    const senhaValida = await argon2.verify(
        configuracao.admin_senha_configuracao_sistema,
        senhaAtual,
    );

    if (!senhaValida) {
        throw { status: 401, message: "Senha atual invalida" };
    }

    const novoHash = await argon2.hash(novaSenha);
    const codigoRecuperacao = gerarCodigoRecuperacao();
    const recoveryHash = await argon2.hash(codigoRecuperacao);

    await db.query(
        `update configuracao_sistema set
            admin_senha_configuracao_sistema = ?,
            codigo_recuperacao_configuracao_sistema = ?
        where id_configuracao_sistema = ?`,
        [novoHash, recoveryHash, idConfiguracaoSistema],
    );

    return {
        message: "Senha alterada com sucesso",
        codigoRecuperacao,
    };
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

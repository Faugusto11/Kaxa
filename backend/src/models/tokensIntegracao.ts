// Tokens de integração externa (#46): credencial para algo de fora (vitrine, cliente de IA via MCP)
// acessar o sistema, separada da sessão do admin.

// Domínios que um token pode alcançar. A granularidade é por domínio, não por rota: o admin decide
// "a vitrine lê anúncios", não lista endpoints.
export const DOMINIOS_INTEGRACAO = [
    "produtos",
    "categorias",
    "familias",
    "anuncios",
    "promocoes",
    "vendas",
    "financeiro",
] as const;

export type DominioIntegracao = (typeof DOMINIOS_INTEGRACAO)[number];

// "escrita" inclui leitura.
export const NIVEIS_ACESSO_INTEGRACAO = ["nenhum", "leitura", "escrita"] as const;

export type NivelAcessoIntegracao = (typeof NIVEIS_ACESSO_INTEGRACAO)[number];

export type EscopoTokenIntegracao = Record<DominioIntegracao, NivelAcessoIntegracao>;

export type TokenIntegracaoExternaBanco = {
    id_token_integracao_externa: number;
    nome_token_integracao_externa: string;
    prefixo_token_integracao_externa: string;
    hash_token_integracao_externa: string;
    escopo_token_integracao_externa: string | Record<string, unknown>;
    data_criacao_token_integracao_externa: Date | string;
    data_expiracao_token_integracao_externa: Date | string | null;
    data_revogacao_token_integracao_externa: Date | string | null;
    data_ultimo_uso_token_integracao_externa: Date | string | null;
};

export type SituacaoTokenIntegracao = "ativo" | "expirado" | "revogado";

// O que a tela de Configurações vê. Nunca leva o hash, e o token em si só existe na criação.
export type TokenIntegracaoPublico = {
    id: number;
    nome: string;
    prefixo: string;
    escopo: EscopoTokenIntegracao;
    situacao: SituacaoTokenIntegracao;
    criadoEm: Date | string;
    expiraEm: Date | string | null;
    revogadoEm: Date | string | null;
    ultimoUsoEm: Date | string | null;
};

export type DadosCriacaoTokenIntegracao = {
    nome?: unknown;
    escopo?: unknown;
    // Dias até expirar; null ou ausente = sem validade.
    validadeDias?: unknown;
};

// Pendurado em `res.locals.tokenIntegracao` pelo middleware, para a rota saber quem chamou.
export type TokenIntegracaoAutenticado = {
    id: number;
    nome: string;
    escopo: EscopoTokenIntegracao;
};

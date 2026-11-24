import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "../utils/banco.js";
import { ErroController } from "../models/utils.js";
import {
    DOMINIOS_INTEGRACAO,
    DOMINIOS_SOMENTE_LEITURA,
    NIVEIS_ACESSO_INTEGRACAO,
    DadosCriacaoTokenIntegracao,
    DominioIntegracao,
    EscopoTokenIntegracao,
    NivelAcessoIntegracao,
    SituacaoTokenIntegracao,
    TokenIntegracaoAutenticado,
    TokenIntegracaoExternaBanco,
    TokenIntegracaoPublico,
} from "../models/tokensIntegracao.js";

// Formato: mmk_<8 hex públicos>_<43 caracteres base64url>. O "mmk_" identifica de onde o token
// veio (como o "ghp_" do GitHub), o que ajuda a reconhecer um vazado num log ou repositório.
const PREFIXO_FORMATO = "mmk_";
const FORMATO_TOKEN = /^mmk_([0-9a-f]{8})_([A-Za-z0-9_-]{43})$/;

const LIMITE_NOME = 100;
// Todo token expira: uma credencial esquecida para de valer sozinha. Os antigos "sem validade"
// continuam valendo até serem revogados.
const LIMITE_VALIDADE_DIAS = 365;

// "Último uso" é auditoria, não contabilidade: gravar a cada requisição seria uma escrita no banco
// por leitura de quem integra. Uma vez por minuto basta para saber se um token esquecido ainda roda.
const INTERVALO_REGISTRO_USO_SEGUNDOS = 60;

const ORDEM_NIVEL: Record<NivelAcessoIntegracao, number> = { nenhum: 0, leitura: 1, escrita: 2 };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const erro = (status: number, message: string): ErroController => ({ status, message });

const lerEscopo = (bruto: TokenIntegracaoExternaBanco["escopo_token_integracao_externa"]) => {
    let objeto: Record<string, unknown> = {};
    try {
        objeto = typeof bruto === "string" ? JSON.parse(bruto) : (bruto ?? {});
    } catch {
        objeto = {};
    }

    // Domínio ausente ou com valor desconhecido vale "nenhum": um escopo corrompido fecha, não abre.
    return Object.fromEntries(
        DOMINIOS_INTEGRACAO.map((dominio) => {
            const nivel = objeto[dominio];
            return [dominio, NIVEIS_ACESSO_INTEGRACAO.includes(nivel as NivelAcessoIntegracao) ? nivel : "nenhum"];
        }),
    ) as EscopoTokenIntegracao;
};

const situacaoDo = (linha: TokenIntegracaoExternaBanco): SituacaoTokenIntegracao => {
    if (linha.data_revogacao_token_integracao_externa) return "revogado";
    const expiracao = linha.data_expiracao_token_integracao_externa;
    if (expiracao && new Date(expiracao).getTime() <= Date.now()) return "expirado";
    return "ativo";
};

const paraPublico = (linha: TokenIntegracaoExternaBanco): TokenIntegracaoPublico => ({
    id: linha.id_token_integracao_externa,
    nome: linha.nome_token_integracao_externa,
    prefixo: linha.prefixo_token_integracao_externa,
    escopo: lerEscopo(linha.escopo_token_integracao_externa),
    situacao: situacaoDo(linha),
    criadoEm: linha.data_criacao_token_integracao_externa,
    expiraEm: linha.data_expiracao_token_integracao_externa,
    revogadoEm: linha.data_revogacao_token_integracao_externa,
    ultimoUsoEm: linha.data_ultimo_uso_token_integracao_externa,
});

const validarEscopo = (escopo: unknown): EscopoTokenIntegracao => {
    if (!escopo || typeof escopo !== "object" || Array.isArray(escopo)) {
        throw erro(400, "Informe o acesso de cada área.");
    }

    const entrada = escopo as Record<string, unknown>;
    const desconhecidos = Object.keys(entrada).filter((chave) => !DOMINIOS_INTEGRACAO.includes(chave as DominioIntegracao));
    if (desconhecidos.length > 0) {
        throw erro(400, `Área desconhecida: ${desconhecidos.join(", ")}.`);
    }

    const resultado = {} as EscopoTokenIntegracao;
    for (const dominio of DOMINIOS_INTEGRACAO) {
        const nivel = entrada[dominio] ?? "nenhum";
        if (!NIVEIS_ACESSO_INTEGRACAO.includes(nivel as NivelAcessoIntegracao)) {
            throw erro(400, `Acesso inválido em ${dominio}: use nenhum, leitura ou escrita.`);
        }
        if (nivel === "escrita" && DOMINIOS_SOMENTE_LEITURA.includes(dominio)) {
            throw erro(400, `${dominio} aceita só leitura.`);
        }
        resultado[dominio] = nivel as NivelAcessoIntegracao;
    }

    if (Object.values(resultado).every((nivel) => nivel === "nenhum")) {
        throw erro(400, "Dê acesso a pelo menos uma área.");
    }

    return resultado;
};

const selecionarColunas = `
    id_token_integracao_externa,
    nome_token_integracao_externa,
    prefixo_token_integracao_externa,
    hash_token_integracao_externa,
    escopo_token_integracao_externa,
    data_criacao_token_integracao_externa,
    data_expiracao_token_integracao_externa,
    data_revogacao_token_integracao_externa,
    data_ultimo_uso_token_integracao_externa
`;

export const listarTokensIntegracao = async (): Promise<TokenIntegracaoPublico[]> => {
    const linhas = (await db.query(
        `select ${selecionarColunas}
        from token_integracao_externa
        order by data_revogacao_token_integracao_externa is not null, data_criacao_token_integracao_externa desc`,
    )) as TokenIntegracaoExternaBanco[];

    return linhas.map(paraPublico);
};

// Devolve o token em texto puro junto com os dados públicos. É a única vez que ele existe fora de
// quem o recebeu: o banco só guarda o hash, e perdê-lo significa gerar outro.
export const criarTokenIntegracao = async (dados: DadosCriacaoTokenIntegracao) => {
    const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";
    if (!nome) throw erro(400, "Dê um nome ao token.");
    if (nome.length > LIMITE_NOME) throw erro(400, `O nome pode ter até ${LIMITE_NOME} caracteres.`);

    const escopo = validarEscopo(dados.escopo);

    const validadeDias = Number(dados.validadeDias);
    if (dados.validadeDias == null || !Number.isInteger(validadeDias) || validadeDias < 1 || validadeDias > LIMITE_VALIDADE_DIAS) {
        throw erro(400, `A validade deve ser de 1 a ${LIMITE_VALIDADE_DIAS} dias.`);
    }

    // O prefixo é único no banco; colisão em 8 hex é improvável, mas sai com outra tentativa em vez
    // de um 500.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
        const idPublico = randomBytes(4).toString("hex");
        const prefixo = `${PREFIXO_FORMATO}${idPublico}`;
        const token = `${prefixo}_${randomBytes(32).toString("base64url")}`;

        try {
            const resultado = await db.query(
                `insert into token_integracao_externa (
                    nome_token_integracao_externa,
                    prefixo_token_integracao_externa,
                    hash_token_integracao_externa,
                    escopo_token_integracao_externa,
                    data_expiracao_token_integracao_externa
                ) values (?, ?, ?, ?, date_add(now(), interval ? day))`,
                [nome, prefixo, hashToken(token), JSON.stringify(escopo), validadeDias],
            );

            const [linha] = (await db.query(
                `select ${selecionarColunas} from token_integracao_externa where id_token_integracao_externa = ?`,
                [Number(resultado.insertId)],
            )) as TokenIntegracaoExternaBanco[];

            return { token, dados: paraPublico(linha) };
        } catch (error) {
            if ((error as { code?: string }).code !== "ER_DUP_ENTRY") throw error;
        }
    }

    throw erro(500, "Não foi possível gerar o token. Tente de novo.");
};

// Revogar não apaga: a linha fica para a lista mostrar quando foi revogado e até quando foi usado.
export const revogarTokenIntegracao = async (id: number) => {
    const resultado = await db.query(
        `update token_integracao_externa
        set data_revogacao_token_integracao_externa = now()
        where id_token_integracao_externa = ? and data_revogacao_token_integracao_externa is null`,
        [id],
    );

    if (Number(resultado.affectedRows) === 0) {
        const [existe] = (await db.query(
            "select 1 from token_integracao_externa where id_token_integracao_externa = ?",
            [id],
        )) as unknown[];
        if (!existe) throw erro(404, "Token não encontrado.");
        // Já revogado: o pedido é o mesmo de antes, responde como sucesso.
    }
};

// Apaga de vez um token que já não vale (revogado ou expirado). Um token ativo precisa ser
// revogado primeiro, para ninguém sumir com uma credencial em uso por engano.
export const excluirTokenIntegracao = async (id: number) => {
    const [linha] = (await db.query(
        `select ${selecionarColunas} from token_integracao_externa where id_token_integracao_externa = ?`,
        [id],
    )) as TokenIntegracaoExternaBanco[];

    if (!linha) throw erro(404, "Token não encontrado.");
    if (situacaoDo(linha) === "ativo") throw erro(409, "Revogue o token antes de excluir.");

    await db.query("delete from token_integracao_externa where id_token_integracao_externa = ?", [id]);
};

export type FalhaTokenIntegracao = "ausente" | "invalido" | "revogado" | "expirado";

export class ErroTokenIntegracao extends Error {
    constructor(public readonly motivo: FalhaTokenIntegracao) {
        super(motivo);
    }
}

// Valida o token de um `Authorization: Bearer`. Não checa escopo: isso é da rota, que sabe o domínio.
export const autenticarTokenIntegracao = async (token: string): Promise<TokenIntegracaoAutenticado> => {
    const formato = FORMATO_TOKEN.exec(token);
    if (!formato) throw new ErroTokenIntegracao("invalido");

    const hash = hashToken(token);
    const [linha] = (await db.query(
        `select ${selecionarColunas}
        from token_integracao_externa
        where prefixo_token_integracao_externa = ?`,
        [`${PREFIXO_FORMATO}${formato[1]}`],
    )) as TokenIntegracaoExternaBanco[];

    // A busca é pelo prefixo; a comparação do hash é em tempo constante, para o tempo de resposta
    // não dizer quantos caracteres do segredo bateram.
    // Hash gravado com tamanho errado (linha corrompida) faria o timingSafeEqual lançar e virar 500.
    const gravado = Buffer.from(linha?.hash_token_integracao_externa ?? "", "hex");
    const calculado = Buffer.from(hash, "hex");
    if (!linha || gravado.length !== calculado.length || !timingSafeEqual(gravado, calculado)) {
        throw new ErroTokenIntegracao("invalido");
    }

    const situacao = situacaoDo(linha);
    if (situacao !== "ativo") throw new ErroTokenIntegracao(situacao);

    db.query(
        `update token_integracao_externa
        set data_ultimo_uso_token_integracao_externa = now()
        where id_token_integracao_externa = ?
          and (data_ultimo_uso_token_integracao_externa is null
               or data_ultimo_uso_token_integracao_externa < now() - interval ? second)`,
        [linha.id_token_integracao_externa, INTERVALO_REGISTRO_USO_SEGUNDOS],
    ).catch((error) => console.error("Falha ao registrar uso do token de integração:", error));

    return {
        id: linha.id_token_integracao_externa,
        nome: linha.nome_token_integracao_externa,
        escopo: lerEscopo(linha.escopo_token_integracao_externa),
    };
};

export const tokenPermite = (
    token: TokenIntegracaoAutenticado,
    dominio: DominioIntegracao,
    nivel: Exclude<NivelAcessoIntegracao, "nenhum">,
) => ORDEM_NIVEL[token.escopo[dominio]] >= ORDEM_NIVEL[nivel];

// Últimas chamadas de um token na API de integração (#47), para o admin ver o que ele fez.
export const listarUsoTokenIntegracao = async (id: number, limite = 100) =>
    db.query(
        `select metodo_uso_token_integracao_externa as metodo, rota_uso_token_integracao_externa as rota,
                status_uso_token_integracao_externa as status, data_uso_token_integracao_externa as data
         from uso_token_integracao_externa
         where id_token_integracao_externa = ?
         order by id_uso_token_integracao_externa desc
         limit ?`,
        [id, limite],
    );

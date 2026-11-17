import type { Response } from "express";
import { db } from "../utils/banco.js";
import { criptografarTexto, descriptografarTexto } from "../utils/criptografia.js";
import type { GrupoNotificacao, NovaNotificacao, Notificacao, PreferenciasNotificacao } from "../models/notificacoes.js";

type LinhaNotificacao = {
    id_notificacao: number;
    origem_notificacao: Notificacao["origem"];
    grupo_notificacao: GrupoNotificacao;
    tipo_notificacao: string;
    titulo_notificacao: string;
    texto_notificacao: string;
    link_notificacao: string | null;
    id_alerta: number | null;
    lida_notificacao: number | boolean;
    data_notificacao: Date;
};

const paraNotificacao = (linha: LinhaNotificacao): Notificacao => ({
    id: linha.id_notificacao,
    origem: linha.origem_notificacao,
    grupo: linha.grupo_notificacao,
    tipo: linha.tipo_notificacao,
    titulo: descriptografarTexto(linha.titulo_notificacao),
    texto: descriptografarTexto(linha.texto_notificacao),
    link: linha.link_notificacao,
    id_alerta: linha.id_alerta,
    lida: Boolean(linha.lida_notificacao),
    data: new Date(linha.data_notificacao).toISOString(),
});

// ---------- Tempo real (SSE) ----------
// Só há um administrador, então cada aba aberta dele é um cliente. A rota é protegida por
// exigirAutenticacao: a conexão só abre com o cookie da sessão.
const clientes = new Set<Response>();
// Abaixo dos 60 s do proxy_read_timeout padrão do nginx, para a conexão ociosa não ser cortada.
const INTERVALO_HEARTBEAT_MS = 25_000;

export const conectarStreamNotificacoes = (res: Response) => {
    res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        // Os dois nginx no caminho (o do contêiner e o do host) seguram a resposta em buffer por
        // padrão; este cabeçalho desliga o buffer só nesta rota.
        "X-Accel-Buffering": "no",
    });
    res.write(": conectado\n\n");
    clientes.add(res);

    const heartbeat = setInterval(() => res.write(": ping\n\n"), INTERVALO_HEARTBEAT_MS);
    res.on("close", () => {
        clearInterval(heartbeat);
        clientes.delete(res);
    });
};

const publicar = (notificacao: Notificacao) => {
    const evento = `event: notificacao\ndata: ${JSON.stringify(notificacao)}\n\n`;
    for (const cliente of clientes) cliente.write(evento);
};

// ---------- Gravação e leitura ----------

// Nunca lança: notificar é efeito colateral e não pode derrubar o processamento de uma venda.
export const criarNotificacao = async (nova: NovaNotificacao): Promise<void> => {
    try {
        const resultado = (await db.query(
            `insert ignore into notificacao (
                origem_notificacao, grupo_notificacao, tipo_notificacao, titulo_notificacao,
                texto_notificacao, link_notificacao, id_alerta, chave_notificacao
            ) values (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                nova.origem,
                nova.grupo,
                nova.tipo,
                criptografarTexto(nova.titulo),
                criptografarTexto(nova.texto),
                nova.link ?? null,
                nova.id_alerta ?? null,
                nova.chave ?? null,
            ],
        )) as { affectedRows: number; insertId: number };
        if (resultado.affectedRows === 0) return; // mesma chave: o evento já foi notificado

        const [linha] = (await db.query(`select * from notificacao where id_notificacao = ?`, [
            Number(resultado.insertId),
        ])) as LinhaNotificacao[];
        if (linha) publicar(paraNotificacao(linha));
    } catch (erro) {
        console.error("Falha ao gravar notificação:", erro);
    }
};

export const listarNotificacoes = async (filtros: { grupo?: GrupoNotificacao; limite: number; deslocamento: number }) => {
    const condicoes = filtros.grupo ? "where grupo_notificacao = ?" : "";
    const parametros = filtros.grupo ? [filtros.grupo] : [];
    const linhas = (await db.query(
        `select * from notificacao ${condicoes}
         order by data_notificacao desc, id_notificacao desc limit ? offset ?`,
        [...parametros, filtros.limite, filtros.deslocamento],
    )) as LinhaNotificacao[];
    const [{ total }] = (await db.query(`select count(*) as total from notificacao ${condicoes}`, parametros)) as {
        total: number;
    }[];
    const naoLidas = (await db.query(
        `select grupo_notificacao as grupo, count(*) as total from notificacao
         where lida_notificacao = false group by grupo_notificacao`,
    )) as { grupo: GrupoNotificacao; total: number }[];

    return {
        notificacoes: linhas.map(paraNotificacao),
        total: Number(total),
        nao_lidas: Object.fromEntries(naoLidas.map((n) => [n.grupo, Number(n.total)])) as Partial<Record<GrupoNotificacao, number>>,
    };
};

export const marcarNotificacaoLida = async (id: number) => {
    await db.query(`update notificacao set lida_notificacao = true where id_notificacao = ?`, [id]);
};

export const marcarTodasNotificacoesLidas = async () => {
    await db.query(`update notificacao set lida_notificacao = true where lida_notificacao = false`);
};

export const buscarPreferenciasNotificacao = async (): Promise<PreferenciasNotificacao> => {
    const [linha] = (await db.query(
        `select mostrar_notificacoes_configuracao_sistema as mostrar, som_notificacoes_configuracao_sistema as som
         from configuracao_sistema where id_configuracao_sistema = 1`,
    )) as { mostrar: number; som: number }[];
    return { mostrar: Boolean(linha?.mostrar ?? true), som: Boolean(linha?.som ?? true) };
};

export const salvarPreferenciasNotificacao = async (prefs: PreferenciasNotificacao) => {
    await db.query(
        `update configuracao_sistema set
            mostrar_notificacoes_configuracao_sistema = ?, som_notificacoes_configuracao_sistema = ?
         where id_configuracao_sistema = 1`,
        [prefs.mostrar, prefs.som],
    );
    return prefs;
};

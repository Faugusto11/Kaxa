import { db } from "../utils/banco.js";
import { totaisDoPeriodo } from "./financeiro.js";
import { criarNotificacao } from "./notificacoes.js";
import { ErroController } from "../models/utils.js";
import {
    Alerta,
    CONDICOES_ALERTA,
    DadosAlerta,
    INDICADORES_ALERTA,
    JANELAS_ALERTA,
    ValoresJanelas,
} from "../models/alertas.js";

type LinhaAlerta = {
    id_alerta: number;
    nome_alerta: string | null;
    indicador_alerta: Alerta["indicador"];
    condicao_alerta: Alerta["condicao"];
    valor_alerta: number | string;
    janela_alerta: Alerta["janela"];
    aviso_percentual_alerta: number;
    disparado_alerta: number | boolean;
};

const diaIso = (data: Date) =>
    `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;

// dia = hoje, mês = do dia 1º até hoje, ano = ano-calendário (o limite do MEI é por ano-calendário).
// "ontem" e "mes_anterior" servem aos pisos, que só fazem sentido com o período fechado.
export const periodosDasJanelas = (agora: Date): Record<keyof ValoresJanelas, { data_de: string; data_ate: string }> => {
    const [ano, mes, dia] = [agora.getFullYear(), agora.getMonth(), agora.getDate()];
    const periodo = (de: Date, ate: Date) => ({ data_de: diaIso(de), data_ate: diaIso(ate) });
    const ontem = new Date(ano, mes, dia - 1);
    return {
        dia: periodo(agora, agora),
        ontem: periodo(ontem, ontem),
        mes: periodo(new Date(ano, mes, 1), agora),
        mes_anterior: periodo(new Date(ano, mes - 1, 1), new Date(ano, mes, 0)),
        ano: periodo(new Date(ano, 0, 1), agora),
    };
};

export const valoresDasJanelas = async (): Promise<ValoresJanelas> => {
    const periodos = periodosDasJanelas(new Date());
    const [dia, ontem, mes, mes_anterior, ano] = await Promise.all([
        totaisDoPeriodo(periodos.dia),
        totaisDoPeriodo(periodos.ontem),
        totaisDoPeriodo(periodos.mes),
        totaisDoPeriodo(periodos.mes_anterior),
        totaisDoPeriodo(periodos.ano),
    ]);
    return { dia, ontem, mes, mes_anterior, ano };
};

const janelaAvaliada = (a: DadosAlerta): keyof ValoresJanelas => {
    if (a.condicao !== "abaixo") return a.janela;
    return a.janela === "dia" ? "ontem" : a.janela === "mes" ? "mes_anterior" : a.janela;
};

const estaDisparado = (a: DadosAlerta, atual: number) => {
    if (a.condicao === "abaixo") return atual < a.valor;
    if (a.condicao === "acima") return atual >= (a.valor * a.aviso_percentual) / 100;
    return atual >= a.valor;
};

const paraAlerta = (linha: LinhaAlerta, valores: ValoresJanelas): Alerta => {
    const dados: DadosAlerta = {
        nome: linha.nome_alerta,
        indicador: linha.indicador_alerta,
        condicao: linha.condicao_alerta,
        valor: Number(linha.valor_alerta),
        janela: linha.janela_alerta,
        aviso_percentual: linha.aviso_percentual_alerta,
    };
    return {
        id: linha.id_alerta,
        ...dados,
        disparado: Boolean(linha.disparado_alerta),
        valor_atual: valores[janelaAvaliada(dados)][dados.indicador],
    };
};

export const listarAlertas = async () => {
    const [linhas, valores] = await Promise.all([
        db.query(`select * from alerta order by criado_em_alerta`) as Promise<LinhaAlerta[]>,
        valoresDasJanelas(),
    ]);
    return { alertas: linhas.map((l) => paraAlerta(l, valores)), valores };
};

export const validarDadosAlerta = (corpo: Partial<DadosAlerta>): DadosAlerta => {
    const erro = (message: string): ErroController => ({ status: 400, message });
    if (!INDICADORES_ALERTA.includes(corpo.indicador!)) throw erro("Escolha o indicador.");
    if (!CONDICOES_ALERTA.includes(corpo.condicao!)) throw erro("Escolha a condição.");
    if (!JANELAS_ALERTA.includes(corpo.janela!)) throw erro("Escolha a janela.");
    // Meta é por dia ou por mês: meta anual não tem linha no gráfico nem barra que faça sentido.
    if (corpo.condicao === "meta" && corpo.janela === "ano") throw erro("Meta vale por dia ou por mês.");
    const valor = Number(corpo.valor);
    if (!(valor > 0) || valor >= 1e10) throw erro("Informe um valor maior que zero.");
    const aviso = corpo.condicao === "acima" ? Math.round(Number(corpo.aviso_percentual ?? 100)) : 100;
    if (!(aviso >= 1 && aviso <= 100)) throw erro("O aviso antecipado vai de 1% a 100%.");
    const nome = typeof corpo.nome === "string" && corpo.nome.trim() ? corpo.nome.trim().slice(0, 80) : null;
    return { nome, indicador: corpo.indicador!, condicao: corpo.condicao!, valor, janela: corpo.janela!, aviso_percentual: aviso };
};

// Uma meta por indicador: a nova substitui a anterior, senão o KPI teria duas barras.
const removerOutraMeta = async (dados: DadosAlerta, idAtual: number | null) => {
    if (dados.condicao !== "meta") return;
    await db.query(
        `delete from alerta where condicao_alerta = 'meta' and indicador_alerta = ? and id_alerta <> ?`,
        [dados.indicador, idAtual ?? 0],
    );
};

export const criarAlerta = async (dados: DadosAlerta) => {
    await removerOutraMeta(dados, null);
    const resultado = (await db.query(
        `insert into alerta (nome_alerta, indicador_alerta, condicao_alerta, valor_alerta, janela_alerta, aviso_percentual_alerta)
         values (?, ?, ?, ?, ?, ?)`,
        [dados.nome, dados.indicador, dados.condicao, dados.valor, dados.janela, dados.aviso_percentual],
    )) as { insertId: number };
    await verificarAlertas();
    return Number(resultado.insertId);
};

// Editar volta o alerta a "não disparado": com a regra nova ele precisa poder avisar de novo.
export const editarAlerta = async (id: number, dados: DadosAlerta) => {
    const resultado = (await db.query(
        `update alerta set nome_alerta = ?, indicador_alerta = ?, condicao_alerta = ?, valor_alerta = ?,
            janela_alerta = ?, aviso_percentual_alerta = ?, disparado_alerta = false
         where id_alerta = ?`,
        [dados.nome, dados.indicador, dados.condicao, dados.valor, dados.janela, dados.aviso_percentual, id],
    )) as { affectedRows: number };
    if (resultado.affectedRows === 0) throw { status: 404, message: "Alerta não encontrado." } as ErroController;
    await removerOutraMeta(dados, id);
    await verificarAlertas();
};

export const excluirAlerta = async (id: number) => {
    await db.query(`delete from alerta where id_alerta = ?`, [id]);
};

// ---------- Verificação ----------

const ROTULO_INDICADOR: Record<Alerta["indicador"], string> = {
    faturamento: "Faturamento",
    vendas: "Vendas",
    unidades: "Unidades vendidas",
    ticket: "Ticket médio",
    lucro: "Lucro",
};
const ROTULO_JANELA = { dia: "hoje", ontem: "ontem", mes: "neste mês", mes_anterior: "no mês passado", ano: `em ${new Date().getFullYear()}` };

const formatar = (indicador: Alerta["indicador"], valor: number) =>
    ["faturamento", "ticket", "lucro"].includes(indicador)
        ? valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
        : Math.round(valor).toLocaleString("pt-BR");

const textoDoDisparo = (a: Alerta) => {
    const janela = a.janela === "ano" ? `em ${new Date().getFullYear()}` : ROTULO_JANELA[janelaAvaliada(a)];
    const atual = formatar(a.indicador, a.valor_atual);
    const alvo = formatar(a.indicador, a.valor);
    if (a.condicao === "abaixo") return `${atual} ${janela}, abaixo de ${alvo}`;
    if (a.condicao === "meta") return `Meta atingida: ${atual} de ${alvo} ${janela}`;
    const usado = ((a.valor_atual / a.valor) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    return `${usado}% de ${alvo} ${janela} (${atual})`;
};

let verificando: Promise<void> | null = null;
let repetir = false;

// Liga e desliga o estado de cada alerta e notifica só na passagem para disparado. O update com
// "disparado_alerta = false" no where garante uma notificação só, mesmo com duas verificações
// simultâneas (webhook e venda manual ao mesmo tempo).
const executarVerificacao = async () => {
    const { alertas } = await listarAlertas();
    for (const alerta of alertas) {
        const disparado = estaDisparado(alerta, alerta.valor_atual);
        if (disparado === alerta.disparado) continue;
        const resultado = (await db.query(
            `update alerta set disparado_alerta = ? where id_alerta = ? and disparado_alerta = ?`,
            [disparado, alerta.id, alerta.disparado],
        )) as { affectedRows: number };
        if (!disparado || resultado.affectedRows === 0) continue;

        await criarNotificacao({
            origem: "alerta",
            grupo: "alertas",
            tipo: alerta.condicao === "abaixo" ? "alerta_piso" : alerta.condicao === "meta" ? "alerta_meta" : "alerta_teto",
            titulo: alerta.nome || `Alerta de ${ROTULO_INDICADOR[alerta.indicador].toLowerCase()}`,
            texto: textoDoDisparo(alerta),
            link: `/financeiro?alerta=${alerta.id}`,
            id_alerta: alerta.id,
        });
    }
};

// Nunca lança: é chamada depois de vendas e webhooks, que não podem falhar por causa dela. Pedido
// que chega com uma verificação em curso agenda mais uma rodada: a atual pode ter lido os valores
// antes da venda nova.
export const verificarAlertas = async (): Promise<void> => {
    if (verificando) {
        repetir = true;
        return verificando;
    }
    verificando = (async () => {
        do {
            repetir = false;
            await executarVerificacao().catch((erro) => console.error("Falha ao verificar alertas:", erro));
        } while (repetir);
    })().finally(() => {
        verificando = null;
    });
    return verificando;
};

// Pisos diários dependem do dia fechar sem venda nenhuma: só uma verificação periódica alcança. De
// hora em hora, para a virada do dia aparecer cedo.
const INTERVALO_VERIFICACAO_MS = 60 * 60_000;
export const iniciarVerificacaoAlertas = () => {
    verificarAlertas();
    setInterval(verificarAlertas, INTERVALO_VERIFICACAO_MS).unref();
};

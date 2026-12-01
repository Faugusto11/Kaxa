import type { TotaisVisaoGeral } from "./financeiro.js";

export type IndicadorAlerta = keyof TotaisVisaoGeral;
export type CondicaoAlerta = "meta" | "acima" | "abaixo";
export type JanelaAlerta = "dia" | "mes" | "ano";

export const INDICADORES_ALERTA: IndicadorAlerta[] = ["faturamento", "vendas", "unidades", "ticket", "lucro"];
export const CONDICOES_ALERTA: CondicaoAlerta[] = ["meta", "acima", "abaixo"];
export const JANELAS_ALERTA: JanelaAlerta[] = ["dia", "mes", "ano"];

export type DadosAlerta = {
    nome: string | null;
    indicador: IndicadorAlerta;
    condicao: CondicaoAlerta;
    valor: number;
    janela: JanelaAlerta;
    aviso_percentual: number;
};

export type Alerta = DadosAlerta & {
    id: number;
    disparado: boolean;
    // Valor do indicador na janela do alerta agora (pisos diário e mensal: ontem e o mês passado, que já fecharam).
    valor_atual: number;
};

// Totais de cada janela, para o formulário mostrar o valor "agora" de qualquer combinação.
export type ValoresJanelas = Record<"dia" | "ontem" | "mes" | "mes_anterior" | "ano", TotaisVisaoGeral>;

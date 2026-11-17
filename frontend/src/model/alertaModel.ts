import type { TotaisVisaoGeralModel } from "./financeiroModel";

export type IndicadorAlerta = keyof TotaisVisaoGeralModel;
export type CondicaoAlerta = "meta" | "acima" | "abaixo";
export type JanelaAlerta = "dia" | "mes" | "ano";

export interface DadosAlertaModel {
  nome: string | null;
  indicador: IndicadorAlerta;
  condicao: CondicaoAlerta;
  valor: number;
  janela: JanelaAlerta;
  aviso_percentual: number;
}

export interface AlertaModel extends DadosAlertaModel {
  id: number;
  disparado: boolean;
  // Valor do indicador na janela agora (piso diário: ontem, que já fechou).
  valor_atual: number;
}

export type ValoresJanelasModel = Record<"dia" | "ontem" | "mes" | "ano", TotaisVisaoGeralModel>;

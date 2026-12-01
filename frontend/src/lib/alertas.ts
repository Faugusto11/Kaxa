import type { DadosAlertaModel, JanelaAlerta, ValoresJanelasModel } from "@/model/alertaModel";
import { formatarIndicador, indicador as dadosIndicador } from "@/lib/indicadores";

const ANO = new Date().getFullYear();
export const ROTULO_JANELA: Record<keyof ValoresJanelasModel, string> = {
  dia: "hoje",
  ontem: "ontem",
  mes: "neste mês",
  mes_anterior: "no mês passado",
  ano: `em ${ANO}`,
};

// Pisos olham o dia ou o mês que já fechou: o atual sempre começa abaixo de qualquer piso.
const JANELA_DO_PISO: Record<JanelaAlerta, keyof ValoresJanelasModel> = { dia: "ontem", mes: "mes_anterior", ano: "ano" };
export const janelaAvaliada = (a: Pick<DadosAlertaModel, "condicao" | "janela">): keyof ValoresJanelasModel =>
  a.condicao === "abaixo" ? JANELA_DO_PISO[a.janela] : a.janela;

export const descreverAlerta = (a: DadosAlertaModel) => {
  const ind = dadosIndicador(a.indicador);
  const nome = a.nome ? `${a.nome} · ` : "";
  if (a.condicao === "meta") {
    return `${nome}${ind.rotulo} atingir ${formatarIndicador(a.indicador, a.valor)} por ${a.janela === "dia" ? "dia" : "mês"}`;
  }
  const verbo = a.condicao === "abaixo" ? "cair abaixo de" : "passar de";
  const aviso = a.condicao === "acima" && a.aviso_percentual < 100 ? ` · avisa em ${a.aviso_percentual}%` : "";
  return `${nome}${ind.rotulo} ${verbo} ${formatarIndicador(a.indicador, a.valor)} ${ROTULO_JANELA[janelaAvaliada(a)]}${aviso}`;
};

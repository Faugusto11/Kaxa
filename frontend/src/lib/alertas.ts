import type { DadosAlertaModel, JanelaAlerta } from "@/model/alertaModel";
import { formatarIndicador, indicador as dadosIndicador } from "@/lib/indicadores";

const ANO = new Date().getFullYear();
export const ROTULO_JANELA: Record<JanelaAlerta | "ontem", string> = {
  dia: "hoje",
  ontem: "ontem",
  mes: "nos últimos 30 dias",
  ano: `em ${ANO}`,
};

// Piso diário olha o dia que já fechou: "hoje" sempre começa abaixo de qualquer piso.
export const janelaAvaliada = (a: Pick<DadosAlertaModel, "condicao" | "janela">) =>
  a.condicao === "abaixo" && a.janela === "dia" ? "ontem" : a.janela;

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

import type { AlertaModel, DadosAlertaModel, JanelaAlerta, ValoresJanelasModel } from "@/model/alertaModel";
import { formatarIndicador, formatarPercentual, indicador as dadosIndicador } from "@/lib/indicadores";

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

// Situação na hora, pelo valor da janela: o `disparado` gravado pode atrasar até uma hora na virada
// do dia ou do mês. Piso não tem porcentagem: ou o valor está acima dele, ou está abaixo.
export const situacaoAlerta = (a: AlertaModel) => {
  const atual = formatarIndicador(a.indicador, a.valor_atual);
  const janela = ROTULO_JANELA[janelaAvaliada(a)];
  if (a.condicao === "abaixo") {
    const ativo = a.valor_atual < a.valor;
    return { ativo, porcento: null, rotulo: ativo ? "Abaixo do piso" : "Acima do piso", detalhe: `${atual} ${janela}` };
  }
  const porcento = Math.max(0, (a.valor_atual / a.valor) * 100);
  const rotulo =
    porcento >= 100
      ? a.condicao === "meta" ? "Atingida" : "Ultrapassado"
      : a.condicao === "acima" && porcento >= a.aviso_percentual ? "Perto do limite" : null;
  return {
    ativo: rotulo !== null,
    porcento,
    rotulo: rotulo ? `${rotulo} · ${formatarPercentual(porcento)}` : formatarPercentual(porcento),
    detalhe: `${atual} de ${formatarIndicador(a.indicador, a.valor)} ${janela}`,
  };
};

// Teto ou piso disparado. Meta atingida é notícia boa: fica fora da faixa de atenção.
export const precisaDeAtencao = (a: AlertaModel) => a.condicao !== "meta" && situacaoAlerta(a).ativo;

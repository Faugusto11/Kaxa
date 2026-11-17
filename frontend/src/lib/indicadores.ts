import type { IndicadorAlerta } from "@/model/alertaModel";

// Formatação dos indicadores do Financeiro (KPIs, gráfico e alertas), num lugar só.
export const formatarMoeda = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const formatarMoedaCurta = (valor: number) =>
  Math.abs(valor) >= 1000
    ? `R$ ${(valor / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
    : formatarMoeda(valor);

export const formatarNumero = (valor: number) => Math.round(valor).toLocaleString("pt-BR");

export const formatarPercentual = (valor: number) =>
  `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export const INDICADORES: { chave: IndicadorAlerta; rotulo: string; moeda: boolean }[] = [
  { chave: "faturamento", rotulo: "Faturamento", moeda: true },
  { chave: "vendas", rotulo: "Vendas", moeda: false },
  { chave: "unidades", rotulo: "Unidades vendidas", moeda: false },
  { chave: "ticket", rotulo: "Ticket médio", moeda: true },
  { chave: "lucro", rotulo: "Lucro das vendas", moeda: true },
];

export const indicador = (chave: IndicadorAlerta) => INDICADORES.find((i) => i.chave === chave)!;

export const formatarIndicador = (chave: IndicadorAlerta, valor: number) =>
  indicador(chave).moeda ? formatarMoeda(valor) : formatarNumero(valor);

export const formatarIndicadorCurto = (chave: IndicadorAlerta, valor: number) =>
  indicador(chave).moeda ? formatarMoedaCurta(valor) : formatarNumero(valor);

// Indicadores que somam no tempo. O ticket é média: meta de ticket não escala com o período.
export const ADITIVOS: IndicadorAlerta[] = ["faturamento", "vendas", "unidades", "lucro"];

// Arredonda para dois dígitos significativos: sugestão de valor ao criar alerta.
export const arredondarSugestao = (valor: number) => {
  if (valor <= 0) return 0;
  const passo = 10 ** (Math.floor(Math.log10(valor)) - 1);
  return Math.round(valor / passo) * passo;
};

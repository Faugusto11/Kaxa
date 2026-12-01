import type { AtributoModel } from "@/model/categoriaModel";

// Filtros de digitação. Os campos numéricos são type="text": o Firefox deixa digitar letra em
// type="number" e devolve o valor vazio.

export const soDigitos = (texto: string, max = 9) => texto.replace(/\D/g, "").slice(0, max);

// Um separador só (vírgula ou ponto) e até 8 dígitos inteiros, o que cabe em decimal(10,2).
export function soDecimal(texto: string, casas = 2): string {
  let limpo = texto.replace(/[^\d.,]/g, "");
  // Colado com milhar: "1.234,56".
  if (/^\d{1,3}(\.\d{3})+,\d*$/.test(limpo)) limpo = limpo.replaceAll(".", "");
  const i = limpo.search(/[.,]/);
  if (i < 0) return limpo.slice(0, 8);
  return limpo.slice(0, Math.min(i, 8)) + limpo[i] + limpo.slice(i + 1).replace(/\D/g, "").slice(0, casas);
}

// Vazio é NaN, nunca zero: quem salva recusa com Number.isFinite.
export const lerNumero = (texto: string) => (texto.trim() ? Number(texto.replace(",", ".")) : NaN);

// Atributo com unidade, ou numérico no ML, só aceita número.
export const filtrarAtributo = (
  a: Pick<AtributoModel, "nome_unidade" | "value_type_ml">,
  texto: string,
) => (a.nome_unidade || a.value_type_ml === "number" ? soDecimal(texto, 4) : texto);

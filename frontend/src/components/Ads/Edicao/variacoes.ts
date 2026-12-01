import type { AnuncioItemDetalhe, StatusAnuncio } from "@/model/anuncioModel";

// Regras de exibição das variações na edição de anúncio, separadas da tela (#63).

export type StatusItem = "ativo" | "pausado" | "encerrado";

export const STATUS_OPCOES: { value: StatusAnuncio; label: string }[] = [
  { value: "ativo", label: "Ativo" },
  { value: "pausado", label: "Pausado" },
  { value: "encerrado", label: "Encerrado" },
];

// Status por item só aceita ativo/pausado por aqui: reabrir um item encerrado no ML normalmente
// não é possível, então esse estado fica só informativo.
export const STATUS_ITEM_OPCOES: { value: "ativo" | "pausado"; label: string }[] = [
  { value: "ativo", label: "Ativo" },
  { value: "pausado", label: "Pausado" },
];

// Cores de token, as mesmas da tela de campanhas: acompanham o tema claro/escuro.
export const STATUS_ITEM_CLASSE: Record<StatusItem, string> = {
  ativo: "bg-primary-soft text-primary-soft-foreground",
  pausado: "bg-warning text-warning-foreground",
  encerrado: "bg-muted text-muted-foreground",
};

export const STATUS_DOT_CLASSE: Record<StatusItem, string> = {
  ativo: "bg-primary",
  pausado: "bg-warning-foreground",
  encerrado: "bg-muted-foreground",
};

export const rotuloStatus = (status: StatusAnuncio) => STATUS_OPCOES.find((o) => o.value === status)?.label ?? status;

// Atributos de variação guardados por item (ver mapearAtributosVariacao no backend). Cor cai em
// COLOR ou MAIN_COLOR conforme o que o ML devolveu — nunca os dois ao mesmo tempo.
const LABEL_ATRIBUTO: Record<string, string> = {
  COLOR: "Cor",
  MAIN_COLOR: "Cor",
  SIZE: "Tamanho",
  GENDER: "Gênero",
};

export const valorCor = (atributos: Record<string, string> | null): string | null =>
  atributos?.COLOR ?? atributos?.MAIN_COLOR ?? null;

export const badgesAtributos = (atributos: Record<string, string> | null): { chave: string; label: string; valor: string }[] => {
  if (!atributos) return [];
  const chaves = ["COLOR", "MAIN_COLOR", "SIZE", "GENDER"].filter((c) => atributos[c]);
  const vistos = new Set<string>();
  const badges: { chave: string; label: string; valor: string }[] = [];
  for (const chave of chaves) {
    const label = LABEL_ATRIBUTO[chave];
    if (vistos.has(label)) continue; // COLOR e MAIN_COLOR mapeiam pro mesmo rótulo "Cor"
    vistos.add(label);
    badges.push({ chave, label, valor: atributos[chave] });
  }
  return badges;
};

// Agrupa variações que só diferem por tamanho (mesma cor + gênero) num único card com abas — sem
// isso, um calçado com 8 tamanhos da mesma cor virava 8 cards idênticos empilhados na tela. Item
// sem cor identificada (produto único, ou variação legada sem atributos) fica no seu próprio grupo.
const chaveGrupo = (item: AnuncioItemDetalhe): string => {
  const cor = valorCor(item.atributos_anuncio_item);
  if (!cor) return `item-${item.id_anuncio_item}`;
  const genero = item.atributos_anuncio_item?.GENDER ?? "";
  return `${cor}|${genero}`;
};

export const agruparItens = (itens: AnuncioItemDetalhe[]): [string, AnuncioItemDetalhe[]][] => {
  const grupos = new Map<string, AnuncioItemDetalhe[]>();
  for (const item of itens) {
    const chave = chaveGrupo(item);
    const lista = grupos.get(chave);
    if (lista) lista.push(item);
    else grupos.set(chave, [item]);
  }
  return [...grupos.entries()];
};

export const labelTamanho = (item: AnuncioItemDetalhe, indice: number): string =>
  item.atributos_anuncio_item?.SIZE ?? item.nome_anuncio_item ?? `Var. ${indice + 1}`;

const formatarPreco = (valor: number) => Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Linha à direita do cabeçalho do cartão, visível mesmo recolhido.
export const resumoGrupo = (grupoItens: AnuncioItemDetalhe[]): string => {
  const abertos = grupoItens.filter((i) => i.status_anuncio_item !== "encerrado");
  if (abertos.length === 0) return "Encerrado";
  const menor = Math.min(...abertos.map((i) => Number(i.valor_venda_anuncio_item) || 0));
  if (grupoItens.length === 1) return formatarPreco(menor);
  return `${grupoItens.length} tamanhos · a partir de ${formatarPreco(menor)}`;
};

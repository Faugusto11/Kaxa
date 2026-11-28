export type Ordenacao = { coluna: string; direcao: "asc" | "desc" } | null;
type Valor = string | number | null | undefined;

// Ordena uma cópia da lista. Vazio (null, undefined, "") fica sempre no fim, nos dois sentidos.
export function ordenarLista<T>(lista: T[], ordem: Ordenacao, valor: (item: T, coluna: string) => Valor): T[] {
  if (!ordem) return lista;
  const sinal = ordem.direcao === "asc" ? 1 : -1;
  return [...lista].sort((a, b) => {
    const va = valor(a, ordem.coluna);
    const vb = valor(b, ordem.coluna);
    const vazioA = va == null || va === "";
    const vazioB = vb == null || vb === "";
    if (vazioA || vazioB) return vazioA === vazioB ? 0 : vazioA ? 1 : -1;
    const comparacao =
      typeof va === "number" && typeof vb === "number"
        ? va - vb
        : String(va).localeCompare(String(vb), "pt-BR", { sensitivity: "base", numeric: true });
    return comparacao * sinal;
  });
}

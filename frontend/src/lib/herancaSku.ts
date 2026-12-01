import type { ProductModel } from "@/model/productModel";

// Cadastro com um SKU que já existe: o backend soma a quantidade ao produto (SKU é único), e a tela
// aproveita o que já está nele.

// Mesma comparação do banco: sem diferenciar maiúsculas nem espaço no fim.
const normalizar = (sku: string) => sku.trim().toLocaleLowerCase();

export const acharPorSku = (produtos: ProductModel[], sku: string) =>
  sku.trim() ? produtos.find((p) => normalizar(p.sku_produto) === normalizar(sku)) : undefined;

// O que foi digitado fica; campo vazio, ou ainda com o valor do SKU anterior, acompanha o novo SKU.
export const herdar = <T>(atual: T, vazio: T, antes: T | undefined, novo: T | undefined): T =>
  atual === vazio || atual === antes ? (novo ?? vazio) : atual;

export async function buscarAtributosDoProduto(id: number): Promise<{ id_atributo: number; valor: string }[]> {
  const res = await fetch(`/api/produtos/${id}`, { credentials: "include" });
  if (!res.ok) throw new Error("Não foi possível carregar os dados deste SKU.");
  const { atributos } = (await res.json()) as { atributos?: { id_atributo: number; valor: string | null }[] };
  return (atributos ?? []).flatMap((a) => (a.valor ? [{ id_atributo: a.id_atributo, valor: a.valor }] : []));
}

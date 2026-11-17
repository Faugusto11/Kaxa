import { Trash } from "@phosphor-icons/react";
import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";

interface ProductRowProps {
  product: ProductModel;
  index: number;
}

function ProductRow({ product, index }: ProductRowProps) {
  const total = product.custo_produto * product.quantidade_produto || 0;

  const { setProdutoEmEdicao, setDialogOpen, setProdutosEmCadastro } = useProductContext();

  function remover(e: React.MouseEvent) {
    e.stopPropagation();
    setProdutosEmCadastro((prev) => prev.filter((_, i) => i !== index));
  }

  return (
    <tr
      onClick={() => { setDialogOpen(true); setProdutoEmEdicao(product); }}
      className="cursor-pointer border-b border-border last:border-b-0 hover:bg-muted/50 transition-colors group"
    >
      <td className="px-3.5 py-3 text-xs font-semibold text-muted-foreground hidden sm:table-cell">
        {String(index + 1).padStart(2, "0")}
      </td>
      <td className="px-3.5 py-3 text-sm font-medium text-foreground sm:min-w-[200px]">
        {product.nome_produto}
      </td>
      <td className="px-3.5 py-3 text-sm text-right text-foreground">
        {product.quantidade_produto}
      </td>
      <td className="px-3.5 py-3 text-sm text-right text-foreground hidden sm:table-cell">
        {product.custo_produto.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-foreground hidden md:table-cell">
        {product.gtin_produto || <span className="text-border">—</span>}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-foreground hidden md:table-cell">
        {product.ncm_produto || <span className="text-border">—</span>}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-foreground hidden md:table-cell">
        {product.cest_produto || <span className="text-border">—</span>}
      </td>
      <td className="pr-2 py-3 text-sm font-bold text-foreground text-right whitespace-nowrap">
        {total.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
      </td>
      <td className="pr-3 py-3 text-right">
        <button
          onClick={remover}
          className="pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 transition-opacity h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 ml-auto"
          title="Remover produto"
        >
          <Trash size={14} />
        </button>
      </td>
    </tr>
  );
}

export default ProductRow;

import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";

interface ProductRowProps {
  product: ProductModel;
  index: number;
}

function ProductRow({ product, index }: ProductRowProps) {
  const total = product.custo_produto * product.quantidade_produto || 0;

  const { setProdutoEmEdicao, setDialogOpen } = useProductContext();

  return (
    <tr
      onClick={() => {setDialogOpen(true) ;setProdutoEmEdicao(product)}}
      className="cursor-pointer border-b border-border last:border-b-0 hover:bg-muted/50 transition-colors group"
    >
      <td className="px-3.5 py-3 text-xs font-semibold text-muted-foreground">
        {String(index + 1).padStart(2, "0")}
      </td>
      <td className="px-3.5 py-3 text-sm font-medium text-foreground min-w-[200px]">
        {product.nome_produto}
      </td>
      <td className="px-3.5 py-3 text-sm text-right text-foreground">
        {product.quantidade_produto}
      </td>
      <td className="px-3.5 py-3 text-sm text-right text-foreground">
        {product.custo_produto.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-foreground">
        {product.gtin_produto || <span className="text-border">—</span>}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-foreground">
        {product.ncm_produto || <span className="text-border">—</span>}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-foreground">
        {product.cest_produto || <span className="text-border">—</span>}
      </td>
      <td className="pr-5 py-3 text-sm font-bold text-foreground text-right whitespace-nowrap">
        {total.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
      </td>
    </tr>
  );
}

export default ProductRow;

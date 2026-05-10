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
      className="cursor-pointer border-b border-[#F3F4F6] last:border-b-0 hover:bg-[#FAFAFA] transition-colors group"
    >
      <td className="px-3.5 py-3 text-xs font-semibold text-[#99A1AF]">
        {String(index + 1).padStart(2, "0")}
      </td>
      <td className="px-3.5 py-3 text-sm font-medium text-[#101828] min-w-[200px]">
        {product.nome_produto}
      </td>
      <td className="px-3.5 py-3 text-sm text-right text-[#101828]">
        {product.quantidade_produto}
      </td>
      <td className="px-3.5 py-3 text-sm text-right text-[#101828]">
        {product.custo_produto.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-[#101828]">
        {product.gtin_produto || <span className="text-[#D1D5DB]">—</span>}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-[#101828]">
        {product.ncm_produto || <span className="text-[#D1D5DB]">—</span>}
      </td>
      <td className="px-3.5 py-3 text-sm font-mono text-[#101828]">
        {product.cest_produto || <span className="text-[#D1D5DB]">—</span>}
      </td>
      <td className="pr-5 py-3 text-sm font-bold text-[#101828] text-right whitespace-nowrap">
        {total.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
      </td>
    </tr>
  );
}

export default ProductRow;

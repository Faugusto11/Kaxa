import React, { useEffect, useState } from "react";
import { type ProductModel } from "@/model/productModel";
import { Button } from "@/components/ui/button";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Plus, Package, ArrowRight } from "lucide-react";
import type { Step1Props } from "../Step1";
import { useProductContext } from "@/Context/ProductContext";
import EditProductDialog from "./EditProductDialog";
import AddProductDialog from "./AddProductDialog";

function EmptyProductList() {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
      <div className="rounded-full bg-muted p-4">
        <Package className="size-6 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-[#6A7282]">
        Nenhum produto adicionado ainda.
      </p>
      <p className="text-xs text-[#99A1AF]">
        Clique em <span className="font-semibold text-[#6A7282]">+</span> para
        cadastrar o primeiro produto.
      </p>
    </div>
  );
}

interface ProductRowProps {
  product: ProductModel;
  index: number;
}

function ProductRow({ product, index }: ProductRowProps) {
  const total =
    product.custo_produto * parseFloat(product.quantidade_produto || "0");

  const { setDialogOpen, setProdutoEmEdicao } = useProductContext();

  function editarProduto() {
    setProdutoEmEdicao(product);
    setDialogOpen(true);
  }

  return (
    <tr
      onClick={editarProduto}
      className="border-b border-[#F3F4F6] last:border-b-0 hover:bg-[#FAFAFA] transition-colors group"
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

function ConsultaSemNotaFiscal({ setSemNotaFiscal }: Step1Props) {
  const {
    produtosEmCadastro,
    dialogOpen,
    setDialogOpen,
    setProdutosEmCadastro,
    produtoEmEdicao,
    setCurrentStep
  } = useProductContext();

  useEffect(() => {
    setProdutosEmCadastro([
      {
        id_produto: 1,
        id_familia: 0,
        id_categoria: 0,
        nome_produto: "Camiseta Básica Branca",
        quantidade_produto: "10",
        custo_produto: 39.9,
        sku_produto: "CAM-BRN-M",
        gtin_produto: "7891234560001",
        ncm_produto: "6109.10.00",
        cest_produto: "28.038.00",
      },
      {
        id_produto: 2,
        id_familia: 0,
        id_categoria: 0,
        nome_produto: "Calça Jeans Slim",
        quantidade_produto: "5",
        custo_produto: 89.9,
        sku_produto: "CAL-JNS-42",
        gtin_produto: undefined,
        ncm_produto: "6203.42.00",
        cest_produto: undefined,
      },
    ]);
  }, []);

  useEffect(() => {
    console.log(produtosEmCadastro);
  }, [produtosEmCadastro]);

  const hasProducts = produtosEmCadastro.length > 0;

  const totalGeral = produtosEmCadastro.reduce(
    (acc, p) => acc + p.custo_produto * parseFloat(p.quantidade_produto || "0"),
    0,
  );

  return (
    <>
      {/* ── Card principal ── */}
      <div className="bg-white rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground uppercase tracking-widest">
              Produtos
            </span>
            {hasProducts && (
              <Badge variant="secondary" className="text-sm font-semibold">
                {produtosEmCadastro.length}
              </Badge>
            )}
          </div>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  onClick={() => setDialogOpen(true)}
                  className="size-8 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                >
                  <Plus />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left" className="text-sm">
                Adicionar produto
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                {[
                  { label: "#", align: "left" },
                  { label: "Nome do Produto", align: "left" },
                  { label: "Qtd.", align: "right" },
                  { label: "Valor Unit.", align: "right" },
                  { label: "EAN", align: "left" },
                  { label: "NCM", align: "left" },
                  { label: "CEST", align: "left" },
                  { label: "Total", align: "right" },
                ].map(({ label, align }, i) => (
                  <th
                    key={label}
                    className={`px-3.5 py-2.5 text-xs text-muted-foreground font-bold tracking-[0.4px] uppercase whitespace-nowrap border-b border-border text-${align} ${i === 8 ? "pr-5" : ""}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hasProducts ? (
                <>
                  {produtosEmCadastro.map((p, i) => (
                    <ProductRow key={p.id_produto} product={p} index={i} />
                  ))}
                  {/* Total row */}
                  <tr className="bg-[#F9FAFB] border-t-2 border-[#E5E7EB]">
                    <td
                      colSpan={7}
                      className="px-3.5 py-2.5 text-xs font-bold text-[#6A7282] uppercase tracking-wide text-right"
                    >
                      Total geral
                    </td>
                    <td className="pr-5 py-2.5 text-sm font-bold text-primary text-right whitespace-nowrap">
                      {totalGeral.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td colSpan={8}>
                    <EmptyProductList />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border border-border bg-[#F9FAFB]">
          <p className="text-xs text-[#6A7282]">
            A chave pode ser lida pelo QR Code da DANFE ou copiada do XML da
            nota.
          </p>
          <p className="text-xs text-[#6A7282] whitespace-nowrap ml-4">
            Possui a chave de acesso?{" "}
            <span
              onClick={() => setSemNotaFiscal(false)}
              className="text-blue-500 underline cursor-pointer hover:text-blue-700 transition-colors"
            >
              Clique aqui
            </span>
          </p>
        </div>
      </div>

      {/* ── Botão próximo passo ── */}
      {hasProducts && (
        <div className="flex justify-end">
          <Button onClick={() => setCurrentStep(2)}  className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2 px-6">
            Próximo passo
            <ArrowRight className="size-4" />
          </Button>
        </div>
      )}

      {produtoEmEdicao ? (
        <EditProductDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
        />
      ) : (
        <AddProductDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}

export default ConsultaSemNotaFiscal;

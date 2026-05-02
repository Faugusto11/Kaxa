import React, { useState } from "react";
import { type ProductModel } from "@/model/productModel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Plus, Package, ArrowRight, EllipsisVertical } from "lucide-react";
import type { Step1Props } from "./Step1";

const inputBase =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-[#101828] outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-white focus:shadow-[0_0_0_3px_rgba(59,130,246,0.08)] border-transparent";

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

interface AddProductDialogProps {
  open: boolean;
  onClose: () => void;
}

function ProductRow({ product, index }: ProductRowProps) {
  const total =
    product.custo_produto * parseFloat(product.quantidade_produto || "0");

  return (
    <tr className="border-b border-[#F3F4F6] last:border-b-0 hover:bg-[#FAFAFA] transition-colors group">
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

function AddProductDialog({ open, onClose }: AddProductDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-xl rounded-2xl p-0 overflow-hidden gap-0">
        {/* Dialog header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-primary/10 p-1.5">
              <Package className="size-4 text-primary" />
            </div>
            <DialogTitle className="text-base font-semibold text-[#101828]">
              Cadastrar Produto
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Form body */}
        <div className="px-6 py-5 space-y-4">
          {/* Row 1: Nome + SKU */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                Nome do Produto <span className="text-red-400">*</span>
              </Label>
              <input
                className={inputBase}
                placeholder="Ex: Camiseta Básica Branca"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                SKU <span className="text-red-400">*</span>
              </Label>
              <input className={inputBase} placeholder="Ex: CAM-BRN-M" />
            </div>
          </div>

          {/* Row 2: Qtd + Custo */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                Quantidade <span className="text-red-400">*</span>
              </Label>
              <input
                className={`${inputBase} text-right`}
                type="number"
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                Custo Unitário <span className="text-red-400">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#6A7282]">
                  R$
                </span>
                <input
                  className={`${inputBase} pl-8 text-right`}
                  type="number"
                  placeholder="0,00"
                />
              </div>
            </div>
          </div>

          {/* Row 3: GTIN / EAN + NCM + CEST */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide flex items-center gap-1">
                GTIN / EAN
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal"
                >
                  opcional
                </Badge>
              </Label>
              <input
                className={`${inputBase} font-mono`}
                placeholder="0000000000000"
                maxLength={14}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide flex items-center gap-1">
                NCM
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal"
                >
                  opcional
                </Badge>
              </Label>
              <input
                className={`${inputBase} font-mono`}
                placeholder="0000.00.00"
                maxLength={10}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide flex items-center gap-1">
                CEST
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal"
                >
                  opcional
                </Badge>
              </Label>
              <input
                className={`${inputBase} font-mono`}
                placeholder="00.000.00"
                maxLength={9}
              />
            </div>
          </div>

          {/* Info note */}
          <p className="text-xs text-[#99A1AF] leading-relaxed bg-[#F9FAFB] rounded-lg px-3 py-2.5 border border-[#E5E7EB]">
            Os campos de família e categoria serão vinculados na etapa seguinte.
          </p>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-[#E5E7EB] bg-[#F9FAFB] flex justify-between sm:justify-between gap-2">
          <Button
            variant="ghost"
            onClick={onClose}
            className="text-[#6A7282] hover:text-[#101828] hover:bg-[#F3F4F6]"
          >
            Cancelar
          </Button>
          <Button
            onClick={onClose}
            className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
          >
            Salvar produto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ConsultaSemNotaFiscal({ setSemNotaFiscal }: Step1Props) {
  const [dialogOpen, setDialogOpen] = useState(false);

  const mockProducts: ProductModel[] = [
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
  ];

  const products = mockProducts;
  const hasProducts = products.length > 0;

  const totalGeral = products.reduce(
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
                {products.length}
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
                  {products.map((p, i) => (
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
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2 px-6">
            Próximo passo
            <ArrowRight className="size-4" />
          </Button>
        </div>
      )}

      <AddProductDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}

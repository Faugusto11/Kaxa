import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Package } from "@phosphor-icons/react";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import { SkuSearchInput } from "@/components/Products/ProducsCreate/SkuSearchInput";
import SelectOrigem from "@/components/Products/SelectOrigem";

interface ProductDialogProps {
  open: boolean;
  onClose: () => void;
}

const inputBase =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border";
const noSpinner =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const EditProductDialog = ({ open, onClose }: ProductDialogProps) => {
  const { produtoEmEdicao, setProdutoEmEdicao, setProdutosEmCadastro } = useProductContext();
  const { allCategories } = useCategorieContext();
  const { allFamilies } = useFamiliesContext();

  function fechaDialogoEdicao() {
    setProdutoEmEdicao(undefined);
    onClose();
  }

  function handleProductInputChange<key extends keyof ProductModel>(
    value: string,
    field: key,
  ) {
    setProdutoEmEdicao((prev) => {
      if (!prev) return prev;

      if (field === "id_categoria" || field === "id_familia" || field === "custo_produto" || field === "quantidade_produto") {
        if (field === "id_familia" && value === "") {
          return {
            ...prev,
            [field]: null,
          } as ProductModel;
        }
        let valueAsNumber = Number(value)
        return {
          ...prev,
          [field]: valueAsNumber,
        } as ProductModel;
      } else {
        return {
          ...prev,
          [field]: value,
        } as ProductModel;
      }
    });
  }

  function saveProduct(e: React.MouseEvent<HTMLButtonElement, MouseEvent>) {
    e.preventDefault();

    if (
      produtoEmEdicao?.nome_produto === "" ||
      produtoEmEdicao?.quantidade_produto.toString() === "" ||
      produtoEmEdicao?.custo_produto.toString() === "" ||
      produtoEmEdicao?.sku_produto === "" ||
      produtoEmEdicao?.id_categoria === 0 ||
      produtoEmEdicao === undefined
    ) {
      return;
    }
    else if (produtoEmEdicao.quantidade_produto.toString().includes('.')) {
      return
    }

    setProdutosEmCadastro((prev) => prev.map((p) => p.id_produto === produtoEmEdicao.id_produto ? produtoEmEdicao : p));

    console.log(produtoEmEdicao)

    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={fechaDialogoEdicao}>
      <DialogContent tamanho="grande" className="rounded-2xl p-0 overflow-hidden gap-0">
        {/* Dialog header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-primary/10 p-1.5">
              <Package className="size-4 text-primary" />
            </div>
            <DialogTitle className="text-base font-semibold text-foreground">
              Editar Produto
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Form body */}
        <div className="px-6 py-5 space-y-4">
          {/* Row 1: Nome + SKU */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Nome do Produto <span className="text-destructive">*</span>
              </Label>
              <input
                className={inputBase}
                placeholder="Ex: Camiseta Básica Branca"
                value={produtoEmEdicao?.nome_produto}
                onChange={(e) =>
                  handleProductInputChange(e.target.value, "nome_produto")
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                SKU <span className="text-destructive">*</span>
              </Label>
              <SkuSearchInput
                inputClassName={inputBase}
                placeholder="Ex: CAM-BRN-M"
                value={produtoEmEdicao?.sku_produto ?? ""}
                onChange={(v) => handleProductInputChange(v, "sku_produto")}
              />
            </div>
          </div>

          {/* Row 2: Qtd + Custo */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Quantidade <span className="text-destructive">*</span>
              </Label>
              <input
                className={`${inputBase} ${noSpinner} text-right`}
                type="number"
                placeholder="0"
                value={produtoEmEdicao?.quantidade_produto}
                step={1}
                min={0}
                onChange={(e) =>
                  handleProductInputChange(e.target.value, "quantidade_produto")
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Custo Unitário <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  R$
                </span>
                <input
                  className={`${inputBase} ${noSpinner} pl-8 text-right`}
                  type="number"
                  placeholder="0,00"
                  min={0.1}
                  step={0.1}
                  value={produtoEmEdicao?.custo_produto}
                  onChange={(e) =>
                    handleProductInputChange(e.target.value, "custo_produto")
                  }
                />
              </div>
            </div>
          </div>

          {/* Row 3: GTIN / EAN + NCM + CEST */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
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
                value={produtoEmEdicao?.gtin_produto}
                onChange={(e) =>
                  handleProductInputChange(e.target.value, "gtin_produto")
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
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
                value={produtoEmEdicao?.ncm_produto}
                onChange={(e) =>
                  handleProductInputChange(e.target.value, "ncm_produto")
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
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
                value={produtoEmEdicao?.cest_produto}
                onChange={(e) =>
                  handleProductInputChange(e.target.value, "cest_produto")
                }
              />
            </div>
          </div>


          {/* Origem da mercadoria: opcional aqui como NCM e CEST; exigida ao anunciar (#61). */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
              Origem da mercadoria
              <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                opcional
              </Badge>
            </Label>
            <SelectOrigem className={inputBase} valor={produtoEmEdicao?.origem_produto} onChange={(v) => setProdutoEmEdicao((prev) => (prev ? { ...prev, origem_produto: v } : prev))} />
          </div>

          {/* Row 4: Família + Categoria */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                Família
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal"
                >
                  opcional
                </Badge>
              </Label>
              <Select
                value={produtoEmEdicao?.id_familia ? String(produtoEmEdicao.id_familia) : ""}
                onValueChange={(value) => handleProductInputChange(value, "id_familia")}
              >
                <SelectTrigger
                  className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto"
                >
                  <SelectValue placeholder="Selecione uma família" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {allFamilies.map((f) => (
                      <SelectItem key={f.id_familia} value={String(f.id_familia)}>
                        {f.nome_familia}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                Categoria
                <span className="text-destructive">*</span>
              </Label>
              <Select
                value={produtoEmEdicao ? String(produtoEmEdicao.id_categoria) : ""}
                onValueChange={(value) => handleProductInputChange(value, "id_categoria")}
              >
                <SelectTrigger
                  className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto"
                >
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {allCategories.map((c) => (
                      <SelectItem key={c.id_categoria} value={String(c.id_categoria)}>
                        {c.nome_categoria}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-between sm:justify-between gap-2">
          <Button
            variant="ghost"
            onClick={fechaDialogoEdicao}
            className="text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            Cancelar
          </Button>
          <Button
            onClick={(e) => saveProduct(e)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
          >
            Salvar produto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditProductDialog;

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
import { CLASSE_CAMPO_COMPACTO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import { CampoNumero } from "@/components/ui/campo-numero";
import { soDigitos } from "@/lib/numeros";
import toast from "react-hot-toast";

interface ProductDialogProps {
  open: boolean;
  onClose: () => void;
}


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

      if (field === "id_categoria" || field === "id_familia") {
        if (field === "id_familia" && value === "") {
          return {
            ...prev,
            [field]: null,
          } as ProductModel;
        }
        const valueAsNumber = Number(value)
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
      produtoEmEdicao?.sku_produto === "" ||
      produtoEmEdicao?.id_categoria === 0 ||
      produtoEmEdicao === undefined
    ) {
      return;
    }
    if (!Number.isInteger(produtoEmEdicao.quantidade_produto)) {
      toast.error("Informe a quantidade.");
      return;
    }
    if (!Number.isFinite(produtoEmEdicao.custo_produto)) {
      toast.error("Informe o custo unitário.");
      return;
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Nome do Produto <span className="text-destructive">*</span>
              </Label>
              <input
                className={CLASSE_CAMPO_COMPACTO}
                placeholder="Ex: Camiseta Básica Branca"
                value={produtoEmEdicao?.nome_produto}
                onChange={(e) =>
                  handleProductInputChange(e.target.value, "nome_produto")
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                SKU <span className="text-destructive">*</span>
              </Label>
              <SkuSearchInput
                inputClassName={CLASSE_CAMPO_COMPACTO}
                placeholder="Ex: CAM-BRN-M"
                value={produtoEmEdicao?.sku_produto ?? ""}
                onChange={(v) => handleProductInputChange(v, "sku_produto")}
              />
            </div>
          </div>

          {/* Row 2: Qtd + Custo */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Quantidade <span className="text-destructive">*</span>
              </Label>
              <CampoNumero
                className={`${CLASSE_CAMPO_COMPACTO} text-right`}
                placeholder="0"
                valor={produtoEmEdicao?.quantidade_produto}
                onValor={(v) => setProdutoEmEdicao((prev) => (prev ? { ...prev, quantidade_produto: v } : prev))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Custo Unitário <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  R$
                </span>
                <CampoNumero
                  className={`${CLASSE_CAMPO_COMPACTO} pl-8 text-right`}
                  placeholder="0,00"
                  casas={2}
                  valor={produtoEmEdicao?.custo_produto}
                  onValor={(v) => setProdutoEmEdicao((prev) => (prev ? { ...prev, custo_produto: v } : prev))}
                />
              </div>
            </div>
          </div>

          {/* Row 3: GTIN / EAN + NCM + CEST */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="0000000000000"
                inputMode="numeric"
                value={produtoEmEdicao?.gtin_produto}
                onChange={(e) =>
                  handleProductInputChange(soDigitos(e.target.value, 14), "gtin_produto")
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
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="0000.00.00"
                inputMode="numeric"
                value={produtoEmEdicao?.ncm_produto}
                onChange={(e) =>
                  handleProductInputChange(soDigitos(e.target.value, 8), "ncm_produto")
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
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="00.000.00"
                inputMode="numeric"
                value={produtoEmEdicao?.cest_produto}
                onChange={(e) =>
                  handleProductInputChange(soDigitos(e.target.value, 7), "cest_produto")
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
            <SelectOrigem className={CLASSE_CAMPO_COMPACTO} valor={produtoEmEdicao?.origem_produto} onChange={(v) => setProdutoEmEdicao((prev) => (prev ? { ...prev, origem_produto: v } : prev))} />
          </div>

          {/* Row 4: Família + Categoria */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex flex-col-reverse justify-between sm:justify-between gap-2">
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

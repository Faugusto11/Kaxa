import React, { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useProductContext } from "@/Context/ProductContext";
import { type ProductModel } from "@/model/productModel";
import { Package } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import SelectOrigem from "@/components/Products/SelectOrigem";
import { Button } from "@/components/ui/button";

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
import { OpcaoCombobox } from "@/components/OpcaoCombobox";
import { SkuSearchInput } from "@/components/Products/ProducsCreate/SkuSearchInput";
import type { AtributoModel } from "@/model/categoriaModel";

interface ProductDialogProps {
  open: boolean;
  onClose: () => void;
}

// Campo em branco é "não medido" (null), não zero — zero passaria por qualquer checagem de
// preenchimento e o Mercado Livre recusaria uma embalagem de 0 cm.
function numeroOuNulo(texto: string): number | null {
  const limpo = texto.replace(",", ".").trim();
  if (!limpo) return null;
  const numero = Number(limpo);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

const inputBase =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border";
const noSpinner =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

function AddProductDialog({ open, onClose }: ProductDialogProps) {
  const { setProdutosEmCadastro, produtosEmCadastro } = useProductContext();
  const { allCategories } = useCategorieContext();
  const { allFamilies } = useFamiliesContext();

  const [nome, setNome] = useState("");
  const [quantidade, setQuantidade] = useState<number | undefined>();
  const [custoUnit, setCustoUnit] = useState<number | undefined>();
  const [SKU, setSKU] = useState("");
  const [GTIN, setGTIN] = useState<string>("");
  const [NCM, setNCM] = useState<string>("");
  const [CEST, setCEST] = useState<string>("");
  const [origem, setOrigem] = useState<number | null>(null);
  // Medidas do pacote pronto para envio (cm e g) — caixa, saco ou envelope, o que for usado. Do
  // produto físico, não da categoria; opcionais porque o
  // Mercado Livre só as exige em parte das categorias — quem cobra é a validação do anúncio.
  const [embalagem, setEmbalagem] = useState({ altura: "", largura: "", comprimento: "", peso: "" });
  const [categoria, setCategoria] = useState<string>("");
  const [familia, setFamilia] = useState<string>("");
  const [atributos, setAtributos] = useState<AtributoModel[]>([]);
  const [valoresAtributos, setValoresAtributos] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!open) {
      setNome("");
      setSKU("");
      setGTIN("");
      setNCM("");
      setCEST("");
      setOrigem(null);
    setEmbalagem({ altura: "", largura: "", comprimento: "", peso: "" });
      setEmbalagem({ altura: "", largura: "", comprimento: "", peso: "" });
      setQuantidade(undefined);
      setCustoUnit(undefined);
      setCategoria("");
      setFamilia("");
      setAtributos([]);

      setValoresAtributos({});
    }
  }, [open]);

  useEffect(() => {
    if (!categoria) { setAtributos([]); setValoresAtributos({}); return; }
    fetch(`/api/categorias/${categoria}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const atrib: AtributoModel[] = d.atributos ?? []
        setAtributos(atrib);
        setValoresAtributos({});
      })
      .catch(() => setAtributos([]));
  }, [categoria]);

  function saveProduct(e: React.MouseEvent<HTMLButtonElement, MouseEvent>) {
    e.preventDefault();

    if (
      nome === "" ||
      quantidade === undefined ||
      custoUnit === undefined ||
      SKU === "" ||
      categoria === ""
    ) {
      return;
    }

    const atributosFaltando = atributos
      .filter((a) => a.obrigatorio_categoria_atributo)
      .some((a) => !valoresAtributos[a.id_atributo]?.trim());
    if (atributosFaltando) return;

    const product: ProductModel = {
      id_produto: produtosEmCadastro.length,
      id_familia: Number(familia) || null,
      id_categoria: Number(categoria),
      nome_produto: nome,
      quantidade_produto: quantidade,
      custo_produto: custoUnit,
      sku_produto: SKU,
      gtin_produto: GTIN,
      ncm_produto: NCM,
      cest_produto: CEST,
      origem_produto: origem,
      altura_embalagem_produto: numeroOuNulo(embalagem.altura),
      largura_embalagem_produto: numeroOuNulo(embalagem.largura),
      comprimento_embalagem_produto: numeroOuNulo(embalagem.comprimento),
      peso_embalagem_produto: numeroOuNulo(embalagem.peso),
      atributos: atributos
        .filter((a) => valoresAtributos[a.id_atributo]?.trim())
        .map((a) => ({ id_atributo: a.id_atributo, valor: valoresAtributos[a.id_atributo].trim() })),
    };
    setProdutosEmCadastro((prev) => [...prev, product]);

    setNome("");
    setSKU("");
    setGTIN("");
    setNCM("");
    setCEST("");
    setOrigem(null);
    setEmbalagem({ altura: "", largura: "", comprimento: "", peso: "" });
    setQuantidade(undefined);
    setCustoUnit(undefined);
    setCategoria("");
    setFamilia("");
    setValoresAtributos({});

    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        tamanho="grande" className="rounded-2xl p-0 overflow-hidden gap-0 flex flex-col max-h-[90vh]"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        {/* Dialog header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-primary/10 p-1.5">
              <Package className="size-4 text-primary" />
            </div>
            <DialogTitle className="text-base font-semibold text-foreground">
              Cadastrar Produto
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Form body */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          {/* Row 1: Nome + SKU */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Nome do Produto <span className="text-destructive">*</span>
              </Label>
              <input
                className={inputBase}
                placeholder="Ex: Camiseta Básica Branca"
                onChange={(e) => setNome(e.target.value)}
                value={nome}
                maxLength={255}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                SKU <span className="text-destructive">*</span>
              </Label>
              <SkuSearchInput
                maxLength={80}
                inputClassName={inputBase}
                placeholder="Ex: CAM-BRN-M"
                onChange={setSKU}
                value={SKU}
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
                placeholder="1"
                min={0}
                step={1}
                onChange={(e) =>
                  setQuantidade(
                    Math.max(1, Math.floor(e.target.valueAsNumber || 1)),
                  )
                }
                value={quantidade}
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
                  placeholder="0.00"
                  min={0.1}
                  step={0.1}
                  onChange={(e) => setCustoUnit(e.target.valueAsNumber)}
                  value={custoUnit}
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
                onChange={(e) => setGTIN(e.target.value)}
                value={GTIN}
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
                maxLength={8}
                onChange={(e) => setNCM(e.target.value)}
                value={NCM}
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
                maxLength={7}
                onChange={(e) => setCEST(e.target.value)}
                value={CEST}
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
            <SelectOrigem className={inputBase} valor={origem} onChange={setOrigem} />
          </div>

          {/* Row 3.5: Embalagem — o pacote pronto para envio (caixa, saco ou envelope), pedido pelo
              Mercado Envios ao publicar. Em pacote achatado, a altura é a espessura. */}
          <div className="grid grid-cols-4 gap-4">
            {([
              ["altura", "Altura", "cm"],
              ["largura", "Largura", "cm"],
              ["comprimento", "Compr.", "cm"],
              ["peso", "Peso", "g"],
            ] as const).map(([campo, rotulo, unidade]) => (
              <div key={campo} className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                  {rotulo}
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal"
                  >
                    {unidade}
                  </Badge>
                </Label>
                <input
                  className={inputBase}
                  inputMode="decimal"
                  placeholder="0"
                  value={embalagem[campo]}
                  onChange={(e) => setEmbalagem((prev) => ({ ...prev, [campo]: e.target.value }))}
                />
              </div>
            ))}
          </div>

          {/* Row 4: Família + Categoria */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1 min-h-5">
                Família
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal"
                >
                  opcional
                </Badge>
              </Label>
              <Select value={familia} onValueChange={(value) => setFamilia(value)}>
                <SelectTrigger
                  className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto"
                >
                  <SelectValue placeholder="Selecione uma família" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {...allFamilies.map((f) => (
                      <SelectItem key={f.id_familia} value={String(f.id_familia)}>
                        {f.nome_familia}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1 min-h-5">
                Categoria
                <span className="text-destructive">*</span>
              </Label>
              <Select value={categoria} onValueChange={(value) => setCategoria(value)}>
                <SelectTrigger
                  className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto"
                >
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {...allCategories.map((c) => (
                      <SelectItem key={c.id_categoria} value={String(c.id_categoria)}>
                        {c.nome_categoria}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
          {/* Atributos obrigatórios da categoria */}
          {atributos.length > 0 && (
            <div className="space-y-2">
              <div className="border-t border-border pt-3">
                <p className="text-xs font-bold text-foreground/70 uppercase tracking-wide mb-3">
                  Atributos da categoria
                </p>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                  {atributos.map((a) => (
                    <div key={a.id_atributo} className="space-y-1.5">
                      <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                        {a.nome_atributo}
                        {a.nome_unidade && (
                          <span className="ml-1 normal-case font-normal text-muted-foreground">
                            ({a.nome_unidade})
                          </span>
                        )}
                        {a.obrigatorio_categoria_atributo ? (
                          <span className="text-destructive ml-1">*</span>
                        ) : (
                          <Badge variant="secondary" className="text-[11px] px-1 py-0 font-normal normal-case tracking-normal">
                            opcional
                          </Badge>
                        )}
                      </Label>
                      {a.opcoes && a.opcoes.length > 0 ? (
                        <OpcaoCombobox
                          opcoes={a.opcoes}
                          restrito={!!a.codigo_atributo_ml}
                          value={valoresAtributos[a.id_atributo] ?? ""}
                          onChange={(v) => setValoresAtributos((prev) => ({ ...prev, [a.id_atributo]: v }))}
                          placeholder={a.codigo_atributo_ml ? "Escolha um valor da lista" : `Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                          inputClassName={inputBase}
                        />
                      ) : (
                        <input
                          className={inputBase}
                          placeholder={`Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                          value={valoresAtributos[a.id_atributo] ?? ""}
                          onChange={(e) =>
                            setValoresAtributos((prev) => ({ ...prev, [a.id_atributo]: e.target.value }))
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-between sm:justify-between gap-2">
          
          <Button
            variant="ghost"
            onClick={onClose}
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
}

export default AddProductDialog;

import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { SelectComBusca } from "@/components/ui/select-busca";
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

import { useCategorieContext } from "@/Context/CategoriesContext";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import { OpcaoCombobox } from "@/components/OpcaoCombobox";
import { SkuSearchInput } from "@/components/Products/ProducsCreate/SkuSearchInput";
import type { AtributoModel } from "@/model/categoriaModel";
import { CLASSE_CAMPO_COMPACTO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import { CampoNumero } from "@/components/ui/campo-numero";
import { acharPorSku, buscarAtributosDoProduto, herdar } from "@/lib/herancaSku";
import { filtrarAtributo, soDecimal, soDigitos } from "@/lib/numeros";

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

const medida = (valor: number | null | undefined) => (valor == null ? "" : String(valor).replace(".", ","));

// O que o cadastro aproveita do produto que já tem o SKU. Quantidade e custo são da entrada nova.
function camposHerdados(p: ProductModel, atributos: { id_atributo: number; valor: string }[]) {
  return {
    nome: p.nome_produto,
    gtin: p.gtin_produto ?? "",
    ncm: p.ncm_produto ?? "",
    cest: p.cest_produto ?? "",
    origem: p.origem_produto ?? null,
    altura: medida(p.altura_embalagem_produto),
    largura: medida(p.largura_embalagem_produto),
    comprimento: medida(p.comprimento_embalagem_produto),
    peso: medida(p.peso_embalagem_produto),
    categoria: String(p.id_categoria),
    familia: p.id_familia ? String(p.id_familia) : "",
    atributos: Object.fromEntries(atributos.map((a) => [a.id_atributo, a.valor])) as Record<number, string>,
  };
}

function AddProductDialog({ open, onClose }: ProductDialogProps) {
  const { setProdutosEmCadastro, produtosEmCadastro, allProducts } = useProductContext();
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
  // Erro de cada campo, mostrado embaixo dele (DEF-26) — antes só havia um aviso no topo da tela.
  const [erros, setErros] = useState<Record<string, string>>({});
  const limparErro = (campo: string) =>
    setErros((prev) => {
      if (!prev[campo]) return prev;
      const resto = { ...prev };
      delete resto[campo];
      return resto;
    });
  const erroDe = (campo: string) =>
    erros[campo] ? <p className="text-xs text-destructive">{erros[campo]}</p> : null;

  const herdado = useRef<ReturnType<typeof camposHerdados> | undefined>(undefined);
  const skuConfirmado = useRef("");

  async function herdarDoSku(sku: string) {
    if (sku === skuConfirmado.current) return;
    skuConfirmado.current = sku;

    const existente = acharPorSku(allProducts, sku);
    let novo: ReturnType<typeof camposHerdados> | undefined;
    if (existente) {
      try {
        novo = camposHerdados(existente, await buscarAtributosDoProduto(existente.id_produto));
      } catch (err) {
        skuConfirmado.current = "";
        toast.error(err instanceof Error ? err.message : "Não foi possível carregar os dados deste SKU.");
        return;
      }
      // O SKU mudou ou o modal fechou durante a consulta.
      if (skuConfirmado.current !== sku) return;
    }

    const antes = herdado.current;
    herdado.current = novo;
    if (!antes && !novo) return;

    setNome((v) => herdar(v, "", antes?.nome, novo?.nome));
    setGTIN((v) => herdar(v, "", antes?.gtin, novo?.gtin));
    setNCM((v) => herdar(v, "", antes?.ncm, novo?.ncm));
    setCEST((v) => herdar(v, "", antes?.cest, novo?.cest));
    setOrigem((v) => herdar(v, null, antes?.origem, novo?.origem));
    setEmbalagem((v) => ({
      altura: herdar(v.altura, "", antes?.altura, novo?.altura),
      largura: herdar(v.largura, "", antes?.largura, novo?.largura),
      comprimento: herdar(v.comprimento, "", antes?.comprimento, novo?.comprimento),
      peso: herdar(v.peso, "", antes?.peso, novo?.peso),
    }));
    setFamilia((v) => herdar(v, "", antes?.familia, novo?.familia));
    setCategoria((v) => herdar(v, "", antes?.categoria, novo?.categoria));
    // Categoria que muda é recarregada no efeito dela, que aplica os valores herdados.
    setValoresAtributos((v) => {
      const ids = [...Object.keys(v), ...Object.keys(novo?.atributos ?? {})].map(Number);
      return Object.fromEntries(ids.map((id) => [id, herdar(v[id] ?? "", "", antes?.atributos[id], novo?.atributos[id])]));
    });
    setErros({});
  }

  useEffect(() => {
    if (!open) {
      herdado.current = undefined;
      skuConfirmado.current = "";
      setErros({});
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
      setAtributos([]);

      setValoresAtributos({});
    }
  }, [open]);

  useEffect(() => {
    if (!categoria) { setAtributos([]); setValoresAtributos({}); return; }
    let cancelado = false;
    fetch(`/api/categorias/${categoria}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelado) return;
        const atrib: AtributoModel[] = d.atributos ?? []
        setAtributos(atrib);
        setValoresAtributos(herdado.current?.categoria === categoria ? herdado.current.atributos : {});
      })
      .catch(() => { if (!cancelado) setAtributos([]); });
    return () => { cancelado = true; };
  }, [categoria]);

  function saveProduct(e: React.MouseEvent<HTMLButtonElement, MouseEvent>) {
    e.preventDefault();

    const novos: Record<string, string> = {};
    if (!nome.trim()) novos.nome = "Informe o nome do produto.";
    if (!SKU.trim()) novos.sku = "Informe o SKU.";
    // Campo numérico apagado vira NaN, não undefined.
    if (quantidade === undefined || Number.isNaN(quantidade)) novos.quantidade = "Informe a quantidade.";
    if (custoUnit === undefined || Number.isNaN(custoUnit)) novos.custo = "Informe o custo unitário.";
    if (!categoria) novos.categoria = "Selecione a categoria.";
    for (const campo of ["altura", "largura", "comprimento", "peso"] as const) {
      if (embalagem[campo].trim() && numeroOuNulo(embalagem[campo]) === null) {
        novos[campo] = "Use um número maior que zero.";
      }
    }
    for (const a of atributos) {
      if (a.obrigatorio_categoria_atributo && !valoresAtributos[a.id_atributo]?.trim()) {
        novos[`atributo-${a.id_atributo}`] = "Preencha este atributo.";
      }
    }
    setErros(novos);
    if (Object.keys(novos).length > 0 || quantidade === undefined || custoUnit === undefined) {
      toast.error("Corrija os campos destacados.");
      return;
    }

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
        tamanho="grande" className="rounded-2xl p-0 overflow-hidden gap-0"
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
                onChange={(e) => { setNome(e.target.value); limparErro("nome"); }}
                value={nome}
                maxLength={255}
                aria-invalid={!!erros.nome}
              />
              {erroDe("nome")}
            </div>
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                SKU <span className="text-destructive">*</span>
              </Label>
              <SkuSearchInput
                maxLength={80}
                inputClassName={CLASSE_CAMPO_COMPACTO}
                placeholder="Ex: CAM-BRN-M"
                onChange={(v) => { setSKU(v); limparErro("sku"); }}
                onConfirmar={herdarDoSku}
                invalido={!!erros.sku}
                value={SKU}
              />
              {erroDe("sku")}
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
                placeholder="1"
                onValor={(v) => { setQuantidade(v); limparErro("quantidade"); }}
                valor={quantidade}
                aria-invalid={!!erros.quantidade}
              />
              {erroDe("quantidade")}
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
                  onValor={(v) => { setCustoUnit(v); limparErro("custo"); }}
                  casas={2}
                  valor={custoUnit}
                  aria-invalid={!!erros.custo}
                />
              </div>
              {erroDe("custo")}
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
                onChange={(e) => setGTIN(soDigitos(e.target.value, 14))}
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
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="0000.00.00"
                inputMode="numeric"
                onChange={(e) => setNCM(soDigitos(e.target.value, 8))}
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
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="00.000.00"
                inputMode="numeric"
                onChange={(e) => setCEST(soDigitos(e.target.value, 7))}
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
            <SelectOrigem className={CLASSE_CAMPO_COMPACTO} valor={origem} onChange={setOrigem} />
          </div>

          {/* Row 3.5: Embalagem — o pacote pronto para envio (caixa, saco ou envelope), pedido pelo
              Mercado Envios ao publicar. Em pacote achatado, a altura é a espessura. */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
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
                  className={CLASSE_CAMPO_COMPACTO}
                  inputMode="decimal"
                  placeholder="0"
                  value={embalagem[campo]}
                  aria-invalid={!!erros[campo]}
                  onChange={(e) => {
                    // Só número: letra digitada não entra (DEF-26).
                    const valor = soDecimal(e.target.value);
                    setEmbalagem((prev) => ({ ...prev, [campo]: valor }));
                    limparErro(campo);
                  }}
                />
                {erroDe(campo)}
              </div>
            ))}
          </div>

          {/* Row 4: Família + Categoria */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <SelectComBusca
                valor={familia}
                onChange={setFamilia}
                opcoes={allFamilies.map((f) => ({ valor: String(f.id_familia), rotulo: f.nome_familia }))}
                placeholder="Selecione uma família"
                className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1 min-h-5">
                Categoria
                <span className="text-destructive">*</span>
              </Label>
              <SelectComBusca
                valor={categoria}
                onChange={(v) => { setCategoria(v); limparErro("categoria"); }}
                opcoes={allCategories.map((c) => ({ valor: String(c.id_categoria), rotulo: c.nome_categoria }))}
                placeholder="Selecione uma categoria"
                invalido={!!erros.categoria}
                className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto"
              />
              {erroDe("categoria")}
            </div>
          </div>
          {/* Atributos obrigatórios da categoria */}
          {atributos.length > 0 && (
            <div className="space-y-2">
              <div className="border-t border-border pt-3">
                <p className="text-xs font-bold text-foreground/70 uppercase tracking-wide mb-3">
                  Atributos da categoria
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {atributos.map((a) => (
                    <div key={a.id_atributo} className="space-y-1.5">
                      <Label className={CLASSE_ROTULO}>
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
                          onChange={(v) => { setValoresAtributos((prev) => ({ ...prev, [a.id_atributo]: v })); limparErro(`atributo-${a.id_atributo}`); }}
                          placeholder={a.codigo_atributo_ml ? "Escolha um valor da lista" : `Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                          inputClassName={CLASSE_CAMPO_COMPACTO}
                        />
                      ) : (
                        <input
                          className={CLASSE_CAMPO_COMPACTO}
                          placeholder={`Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                          value={valoresAtributos[a.id_atributo] ?? ""}
                          aria-invalid={!!erros[`atributo-${a.id_atributo}`]}
                          onChange={(e) => {
                            setValoresAtributos((prev) => ({ ...prev, [a.id_atributo]: filtrarAtributo(a, e.target.value) }));
                            limparErro(`atributo-${a.id_atributo}`);
                          }}
                        />
                      )}
                      {erroDe(`atributo-${a.id_atributo}`)}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex flex-col-reverse justify-between sm:justify-between gap-2">
          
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

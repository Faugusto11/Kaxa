import { ArrowLeft, ArrowRight, Check, ArrowCounterClockwise, Tag, Warning, Trash } from "@phosphor-icons/react";
import { Redacted } from "@/Context/DemoModeContext";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useProductContext } from "@/Context/ProductContext";
import { useCategorieContext } from "@/Context/CategoriesContext";
import type { ProductModel } from "@/model/productModel";
import type { AtributoModel } from "@/model/categoriaModel";
import { useEffect, useState } from "react";
import { acharPorSku, buscarAtributosDoProduto } from "@/lib/herancaSku";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import { SkuSearchInput } from "@/components/Products/ProducsCreate/SkuSearchInput";
import { CampoNumero } from "@/components/ui/campo-numero";
import { filtrarAtributo, soDigitos } from "@/lib/numeros";

function EditarNF() {
  const { notaNFe, produtosEmCadastro, setProdutosEmCadastro, setCurrentStep, restaurarItensNFe, allProducts, carregandoProdutos } =
    useProductContext();
  const { allCategories } = useCategorieContext();
  const { setDirty } = useUnsavedChanges();

  // cache: id_categoria → required attrs
  const [atributosCache, setAtributosCache] = useState<Record<number, AtributoModel[]>>({});

  // modal state for per-product required attributes
  const [atributosModalIdx, setAtributosModalIdx] = useState<number | null>(null);
  const [atributosModalLista, setAtributosModalLista] = useState<AtributoModel[]>([]);
  const [atributosModalValores, setAtributosModalValores] = useState<Record<number, string>>({});

  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground bg-transparent outline-none transition-all hover:border-border hover:bg-muted focus:border-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent";

  function updateItem<K extends keyof ProductModel>(index: number, field: K, value: ProductModel[K]) {
    setProdutosEmCadastro((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }

  async function handleCategoriaChange(idx: number, categoriaId: number) {
    setDirty(true);
    updateItem(idx, "id_categoria", categoriaId);
    updateItem(idx, "atributos", []);
    await carregarAtributos(categoriaId);
  }

  async function carregarAtributos(categoriaId: number) {
    if (!atributosCache[categoriaId]) {
      try {
        const res = await fetch(`/api/categorias/${categoriaId}`, { credentials: "include" });
        const d = await res.json();
        const todos: AtributoModel[] = d.atributos ?? [];
        setAtributosCache((prev) => ({ ...prev, [categoriaId]: todos }));
      } catch {
        setAtributosCache((prev) => ({ ...prev, [categoriaId]: [] }));
      }
    }
  }

  // Item cujo SKU já existe leva a categoria e os atributos do produto; o resto vem da nota.
  async function herdarDoSku(sku: string) {
    const existente = acharPorSku(allProducts, sku);
    if (!existente) return;
    try {
      const [atributos] = await Promise.all([
        buscarAtributosDoProduto(existente.id_produto),
        carregarAtributos(existente.id_categoria),
      ]);
      setProdutosEmCadastro((prev) =>
        prev.map((item) =>
          item.sku_produto === sku &&
          (!item.id_categoria || (item.id_categoria === existente.id_categoria && !item.atributos?.length))
            ? { ...item, id_categoria: existente.id_categoria, atributos }
            : item,
        ),
      );
    } catch {
      // Sem a ficha, a categoria continua para o usuário escolher.
    }
  }

  // Sair de um SKU existente desfaz o que veio dele, para não ir parar em outro produto.
  function alterarSku(idx: number, sku: string) {
    setProdutosEmCadastro((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const anterior = acharPorSku(allProducts, item.sku_produto);
        const herdou = anterior && anterior.id_categoria === item.id_categoria;
        return herdou ? { ...item, sku_produto: sku, id_categoria: 0, atributos: [] } : { ...item, sku_produto: sku };
      }),
    );
  }

  const herdarDaNota = () => notaNFe?.itens.forEach((item) => item.codigo_fornecedor && herdarDoSku(item.codigo_fornecedor));

  useEffect(() => {
    if (!carregandoProdutos) herdarDaNota();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregandoProdutos, notaNFe]);

  function abrirAtributosModal(idx: number) {
    const produto = produtosEmCadastro[idx];
    if (!produto.id_categoria) return;

    const lista = atributosCache[produto.id_categoria] ?? [];
    const valoresAtuais: Record<number, string> = {};
    for (const a of produto.atributos ?? []) {
      valoresAtuais[a.id_atributo] = a.valor;
    }

    setAtributosModalIdx(idx);
    setAtributosModalLista(lista);
    setAtributosModalValores(valoresAtuais);
  }

  function salvarAtributosModal() {
    if (atributosModalIdx === null) return;
    const atributos = atributosModalLista
      .filter((a) => atributosModalValores[a.id_atributo]?.trim())
      .map((a) => ({ id_atributo: a.id_atributo, valor: atributosModalValores[a.id_atributo].trim() }));
    updateItem(atributosModalIdx, "atributos", atributos);
    setAtributosModalIdx(null);
  }

  // per-product required attr status
  function getAtributosStatus(produto: ProductModel): "ok" | "pending" | "none" {
    if (!produto.id_categoria) return "none";
    const lista = atributosCache[produto.id_categoria];
    if (!lista) return "none"; // not loaded yet
    if (lista.length === 0) return "none";
    const obrigatorios = lista.filter((a) => a.obrigatorio_categoria_atributo);
    if (obrigatorios.length === 0) return "none";
    const filled = obrigatorios.every((a) =>
      (produto.atributos ?? []).some((pa) => pa.id_atributo === a.id_atributo && pa.valor.trim()),
    );
    return filled ? "ok" : "pending";
  }

  const todosComCategoria = produtosEmCadastro.every((p) => p.id_categoria > 0);
  const algumAtributoFaltando = produtosEmCadastro.some((p) => getAtributosStatus(p) === "pending");

  const algumNumeroInvalido = produtosEmCadastro.some(
    (p) => !Number.isInteger(p.quantidade_produto) || p.quantidade_produto < 1 || !Number.isFinite(p.custo_produto),
  );

  const valorFormatado = notaNFe?.valor_total?.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  return (
    <div onChangeCapture={() => setDirty(true)}>
      {/* Informações da nota */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-4 sm:px-6 py-4 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-border">
          <div className="min-w-0">
            <div className="text-base font-bold text-foreground">Informações da Nota</div>
            <div className="text-sm text-muted-foreground mt-0.5 break-all">Chave: <Redacted>{notaNFe?.codigo_nfe}</Redacted></div>
          </div>
          <span className="inline-flex items-center gap-1.5 bg-primary-soft text-primary-soft-foreground rounded-full px-2.5 py-1 text-xs font-bold">
            <Check size={12} /> Nota Válida
          </span>
        </div>
        <div className="p-4 sm:p-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {[
              { label: "Razão Social do Fornecedor", val: notaNFe?.fornecedor ?? "—", redact: true },
              { label: "CNPJ Emissor", val: notaNFe?.cnpj_fornecedor ?? "—", mono: true, redact: true },
              { label: "Data de Emissão", val: notaNFe?.data_emissao ? new Date(notaNFe.data_emissao + "T00:00:00").toLocaleDateString("pt-BR") : "—" },
              { label: "Número da Nota", val: notaNFe?.numero_nota ?? "—", mono: true, redact: true },
              { label: "Valor Total", val: valorFormatado ?? "—", green: true },
              { label: "Qtd. de Itens", val: `${notaNFe?.itens?.length ?? 0} itens` },
            ].map(({ label, val, mono, green, redact }) => (
              <div key={label} className="bg-muted rounded-[10px] px-4 py-3.5">
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-[0.4px] mb-1">{label}</div>
                <div className={`text-sm font-bold leading-snug break-words ${green ? "text-primary" : "text-foreground"} ${mono ? "font-mono tracking-[0.3px]" : ""}`}>
                  {redact ? <Redacted>{val}</Redacted> : val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabela de itens */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-border">
          <div>
            <div className="text-base font-bold text-foreground">Itens da Nota</div>
            <div className="text-sm text-muted-foreground mt-0.5">
              Edite na tabela. Defina a categoria e preencha atributos obrigatórios de cada produto.
            </div>
          </div>
          <button
            onClick={() => { restaurarItensNFe(); herdarDaNota(); }}
            className="inline-flex items-center gap-1.5 px-3.5 py-[7px] border-[1.5px] border-border bg-card rounded-xl text-sm font-semibold text-muted-foreground hover:border-foreground hover:text-foreground"
          >
            <ArrowCounterClockwise size={14} /> Restaurar Original
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-muted">
                {["#", "Nome do Produto", "SKU", "Categoria", "Qtd.", "Valor Unit.", "EAN", "NCM", "CEST", "Total", ""].map((h, i) => (
                  <th
                    key={i}
                    className={`px-3.5 py-2.5 text-xs font-bold text-muted-foreground tracking-[0.4px] uppercase whitespace-nowrap border-b border-border ${i === 4 || i === 5 || i === 9 ? "text-right" : "text-left"} ${i === 9 ? "pr-2" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {produtosEmCadastro.map((item, idx) => {
                const attrStatus = getAtributosStatus(item);
                const temAtributos = !!item.id_categoria && (atributosCache[item.id_categoria]?.length ?? 0) > 0;

                return (
                  <tr key={idx} className="border-b border-border last:border-b-0 hover:bg-muted/50">
                    <td className="px-3.5 py-0">
                      <div className="py-2.5 text-[12px] font-semibold text-muted-foreground">{idx + 1}</div>
                    </td>
                    <td>
                      <div className="px-3.5 py-2 flex items-center min-w-[180px]">
                        <input
                          className={inputBase}
                          value={item.nome_produto}
                          onChange={(e) => updateItem(idx, "nome_produto", e.target.value)}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="px-3.5 py-2 flex items-center min-w-[150px]">
                        <SkuSearchInput
                          inputClassName={`${inputBase} font-mono text-sm`}
                          placeholder="SKU"
                          value={item.sku_produto}
                          onChange={(v) => alterarSku(idx, v)}
                          onConfirmar={herdarDoSku}
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-1 min-w-[160px]">
                        <Select
                          value={item.id_categoria ? String(item.id_categoria) : ""}
                          onValueChange={(v) => handleCategoriaChange(idx, Number(v))}
                        >
                          <SelectTrigger className="h-8 text-xs bg-muted border-transparent hover:border-border flex-1">
                            <SelectValue placeholder="Selecionar..." />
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
                        {temAtributos && (
                          <button
                            onClick={() => abrirAtributosModal(idx)}
                            title={attrStatus === "ok" ? "Atributos preenchidos" : "Preencher atributos obrigatórios"}
                            className={`shrink-0 h-8 w-8 rounded-xl flex items-center justify-center border transition-colors ${
                              attrStatus === "ok"
                                ? "border-primary/30 bg-primary-soft text-primary-soft-foreground"
                                : "border-border bg-muted text-muted-foreground"
                            }`}
                          >
                            {attrStatus === "ok" ? <Tag size={14} /> : <Warning size={14} />}
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="py-2 flex items-center justify-end">
                        <CampoNumero
                          className={`${inputBase} text-right max-w-[72px] aria-invalid:border-destructive`}
                          valor={item.quantidade_produto}
                          aria-label="Quantidade"
                          aria-invalid={!Number.isInteger(item.quantidade_produto) || item.quantidade_produto < 1}
                          onValor={(v) => updateItem(idx, "quantidade_produto", v)}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="px-3.5 py-2 flex items-center justify-end">
                        <CampoNumero
                          className={`${inputBase} text-right max-w-[90px] aria-invalid:border-destructive`}
                          casas={2}
                          valor={item.custo_produto}
                          aria-label="Valor unitário"
                          aria-invalid={!Number.isFinite(item.custo_produto)}
                          onValor={(v) => updateItem(idx, "custo_produto", v)}
                        />
                      </div>
                    </td>
                    {([["gtin_produto", 14], ["ncm_produto", 8], ["cest_produto", 7]] as const).map(([field, max]) => (
                      <td key={field}>
                        <div className="px-3.5 py-2 flex items-center">
                          <input
                            className={`${inputBase} font-mono text-sm min-w-[90px]`}
                            inputMode="numeric"
                            value={item[field] ?? ""}
                            onChange={(e) => updateItem(idx, field, soDigitos(e.target.value, max) || undefined)}
                          />
                        </div>
                      </td>
                    ))}
                    <td>
                      <div className="pr-2 py-2.5 text-sm font-bold text-foreground whitespace-nowrap text-right">
                        {(item.custo_produto * item.quantidade_produto || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </div>
                    </td>
                    <td className="pr-3 py-2">
                      <button
                        onClick={() => {
                          setDirty(true);
                          setProdutosEmCadastro((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="Remover item"
                      >
                        <Trash size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex w-full items-center justify-end gap-3 mb-5">
        <Button
          onClick={() => setCurrentStep(3)}
          disabled={!todosComCategoria || algumAtributoFaltando || algumNumeroInvalido}
          title={
            !todosComCategoria
              ? "Selecione a categoria de todos os produtos"
              : algumAtributoFaltando
              ? "Preencha os atributos obrigatórios de todos os produtos"
              : algumNumeroInvalido
              ? "Informe quantidade inteira e valor de todos os produtos"
              : undefined
          }
          className="gap-2"
        >
          Prosseguir para Confirmação <ArrowRight />
        </Button>
        <Button variant="outline" onClick={() => setCurrentStep(1)}>
          <ArrowLeft /> Voltar
        </Button>
      </div>

      {/* Modal de atributos obrigatórios por produto */}
      <Dialog open={atributosModalIdx !== null} onOpenChange={(v) => { if (!v) setAtributosModalIdx(null); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Tag size={18} className="text-primary" />
              Atributos
            </DialogTitle>
            {atributosModalIdx !== null && (
              <p className="text-sm text-muted-foreground break-words">{produtosEmCadastro[atributosModalIdx]?.nome_produto}</p>
            )}
          </DialogHeader>
          <div className="px-6 py-5 space-y-4">
            {atributosModalLista.map((a) => (
              <div key={a.id_atributo} className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                  {a.nome_atributo}
                  {a.nome_unidade && (
                    <span className="ml-1 normal-case font-normal text-muted-foreground">({a.nome_unidade})</span>
                  )}
                  {!!a.obrigatorio_categoria_atributo && <span className="text-destructive ml-1">*</span>}
                </Label>
                <input
                  className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border"
                  placeholder={`Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                  value={atributosModalValores[a.id_atributo] ?? ""}
                  onChange={(e) =>
                    setAtributosModalValores((prev) => ({ ...prev, [a.id_atributo]: filtrarAtributo(a, e.target.value) }))
                  }
                />
              </div>
            ))}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex flex-col-reverse justify-between sm:justify-between gap-2">
            <Button variant="ghost" onClick={() => setAtributosModalIdx(null)}>Cancelar</Button>
            <Button onClick={salvarAtributosModal} className="bg-primary text-primary-foreground hover:bg-primary/90">
              Salvar atributos
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default EditarNF;

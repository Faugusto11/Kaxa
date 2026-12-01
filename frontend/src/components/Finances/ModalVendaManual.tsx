import { Redacted, useDemoMode } from "@/Context/DemoModeContext";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Plus, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";
import type { VendaDetalheModel } from "@/model/vendaModel";
import { lerNumero, soDecimal, soDigitos } from "@/lib/numeros";

// Registro e edição de venda feita fora do Mercado Livre (#50). A baixa de estoque, o custo e a
// checagem de estoque disponível acontecem no backend, dentro de uma transação; aqui a checagem é
// só para avisar antes de enviar. O valor total não é digitado: sai da soma dos itens.

const CANAIS = ["Loja física", "WhatsApp", "Instagram", "Evento"];

type LinhaItem = { chave: number; id_produto: number | null; quantidade: string; valor: string };

const formatarPreco = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const numero = lerNumero;

// Valor de um <input type="datetime-local"> no fuso do navegador, que é o da loja.
const paraDatetimeLocal = (data: Date) => {
  const local = new Date(data.getTime() - data.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const inputClass =
  "w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-kaxa-green/40 focus:border-kaxa-green";

function ProdutoCombobox({
  produtos,
  valor,
  onChange,
}: {
  produtos: ProductModel[];
  valor: ProductModel | null;
  onChange: (produto: ProductModel) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState<string | null>(null);

  const { demoMode } = useDemoMode();
  const exibido = busca ?? (valor ? (demoMode ? valor.nome_produto : `${valor.nome_produto} (${valor.sku_produto})`) : "");
  const termo = (busca ?? "").trim().toLowerCase();
  const filtrados = produtos
    .filter(
      (p) =>
        !termo ||
        p.nome_produto.toLowerCase().includes(termo) ||
        p.sku_produto.toLowerCase().includes(termo) ||
        (p.gtin_produto ?? "").includes(termo),
    )
    .slice(0, 50);

  return (
    <div className="relative">
      <input
        className={inputClass}
        placeholder="Buscar produto por nome, SKU ou EAN"
        value={exibido}
        autoComplete="off"
        onChange={(e) => {
          setBusca(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() =>
          setTimeout(() => {
            setAberto(false);
            setBusca(null);
          }, 150)
        }
      />
      {aberto && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-border bg-card shadow-lg overflow-hidden max-h-[200px] overflow-y-auto">
          {filtrados.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-muted-foreground">Nenhum produto encontrado.</p>
          ) : (
            filtrados.map((p) => (
              <button
                key={p.id_produto}
                type="button"
                className="w-full text-left px-3 py-2 hover:bg-muted/60"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(p);
                  setAberto(false);
                  setBusca(null);
                }}
              >
                <span className="block text-sm font-medium text-foreground">{p.nome_produto}</span>
                <span className="block text-[11px] text-muted-foreground">
                  <Redacted>{p.sku_produto}</Redacted> · estoque {p.quantidade_produto}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

interface ModalVendaManualProps {
  aberto: boolean;
  onOpenChange: (aberto: boolean) => void;
  // Presente na edição; ausente no registro de venda nova.
  venda?: VendaDetalheModel | null;
  onSalvo: (venda: VendaDetalheModel) => void;
}

export default function ModalVendaManual({ aberto, onOpenChange, venda, onSalvo }: ModalVendaManualProps) {
  const { allProducts, buscaTodosProdutos } = useProductContext();
  const edicao = !!venda;

  const [dataVenda, setDataVenda] = useState(() =>
    venda ? paraDatetimeLocal(new Date(venda.data_venda)) : paraDatetimeLocal(new Date()),
  );
  const [comprador, setComprador] = useState(venda?.nome_comprador_venda ?? "");
  const [canal, setCanal] = useState(venda?.canal_venda ?? "");
  const [cidade, setCidade] = useState(venda?.cidade_venda ?? "");
  const [uf, setUf] = useState(venda?.estado_venda ?? "");
  const [itens, setItens] = useState<LinhaItem[]>(() =>
    venda
      ? venda.itens.map((i, idx) => ({
          chave: idx,
          id_produto: i.id_produto,
          quantidade: String(i.quantidade_venda_item),
          valor: String(i.valor_venda_item).replace(".", ","),
        }))
      : [{ chave: 0, id_produto: null, quantidade: "1", valor: "" }],
  );
  const [salvando, setSalvando] = useState(false);

  const produtosPorId = useMemo(() => new Map(allProducts.map((p) => [p.id_produto, p])), [allProducts]);

  // Na edição, o que a própria venda já baixou volta a estar disponível para ela.
  const jaBaixadoPorProduto = useMemo(() => {
    const mapa = new Map<number, number>();
    if (venda?.status_venda === "pago") {
      for (const i of venda.itens) if (i.id_produto) mapa.set(i.id_produto, i.quantidade_venda_item);
    }
    return mapa;
  }, [venda]);

  const disponivel = (idProduto: number) =>
    (produtosPorId.get(idProduto)?.quantidade_produto ?? 0) + (jaBaixadoPorProduto.get(idProduto) ?? 0);

  const total = itens.reduce((soma, i) => {
    const q = numero(i.quantidade);
    const v = numero(i.valor);
    return Number.isFinite(q) && Number.isFinite(v) ? soma + q * v : soma;
  }, 0);

  const atualizarItem = (chave: number, campos: Partial<LinhaItem>) =>
    setItens((atual) => atual.map((i) => (i.chave === chave ? { ...i, ...campos } : i)));

  const salvar = async () => {
    if (!dataVenda) return toast.error("Informe a data da venda.");
    if (itens.some((i) => !i.id_produto)) return toast.error("Escolha o produto de todos os itens.");
    const ids = itens.map((i) => i.id_produto);
    if (new Set(ids).size !== ids.length) {
      return toast.error("O mesmo produto aparece em mais de uma linha; junte as quantidades numa só.");
    }
    for (const i of itens) {
      const q = numero(i.quantidade);
      const v = numero(i.valor);
      const nome = produtosPorId.get(i.id_produto!)?.nome_produto ?? "produto";
      if (!Number.isInteger(q) || q <= 0) return toast.error(`Quantidade inválida em ${nome}.`);
      if (!Number.isFinite(v) || v < 0 || i.valor.trim() === "") return toast.error(`Informe o valor unitário de ${nome}.`);
      if (q > disponivel(i.id_produto!)) {
        return toast.error(`${nome}: só há ${disponivel(i.id_produto!)} em estoque.`);
      }
    }

    setSalvando(true);
    try {
      const res = await fetch(edicao ? `/api/vendas/${venda!.id_venda}` : "/api/vendas", {
        method: edicao ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data_venda: dataVenda,
          nome_comprador_venda: comprador,
          canal_venda: canal,
          cidade_venda: cidade,
          estado_venda: uf,
          itens: itens.map((i) => ({
            id_produto: i.id_produto,
            quantidade_venda_item: numero(i.quantidade),
            valor_venda_item: numero(i.valor),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar a venda.");
      toast.success(edicao ? "Venda atualizada." : "Venda registrada e estoque baixado.");
      buscaTodosProdutos();
      onSalvo(data as VendaDetalheModel);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar a venda.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!salvando) onOpenChange(v); }}>
      <DialogContent tamanho="grande" className="rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 pr-14 border-b border-border">
          <DialogTitle className="text-base font-semibold text-foreground">
            {edicao ? <>Editar venda <Redacted>{venda!.cod_venda}</Redacted></> : "Registrar venda"}
          </DialogTitle>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Venda feita fora do Mercado Livre. O estoque dos produtos é baixado ao salvar; nenhum anúncio é alterado.
          </p>
        </DialogHeader>

        <div className="px-6 py-5 flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Data e hora</label>
              <input type="datetime-local" className={inputClass} value={dataVenda} onChange={(e) => setDataVenda(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Canal de venda</label>
              <input
                className={inputClass}
                list="canais-venda-manual"
                placeholder="Loja física, WhatsApp..."
                maxLength={60}
                value={canal}
                onChange={(e) => setCanal(e.target.value)}
              />
              <datalist id="canais-venda-manual">
                {CANAIS.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Comprador (opcional)</label>
              <input className={inputClass} maxLength={150} value={comprador} onChange={(e) => setComprador(e.target.value)} />
            </div>
            <div className="grid grid-cols-[1fr_5rem] gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Cidade (opcional)</label>
                <input className={inputClass} maxLength={100} value={cidade} onChange={(e) => setCidade(e.target.value.replace(/\d/g, ""))} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">UF</label>
                <input
                  className={`${inputClass} uppercase`}
                  maxLength={2}
                  value={uf}
                  onChange={(e) => setUf(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Itens</p>
            {itens.map((item) => {
              const produto = item.id_produto ? produtosPorId.get(item.id_produto) ?? null : null;
              const q = numero(item.quantidade);
              const acima = !!item.id_produto && Number.isFinite(q) && q > disponivel(item.id_produto);
              return (
                <div key={item.chave} className="grid grid-cols-[1fr_1fr_2.25rem] sm:grid-cols-[1fr_5rem_7rem_2.25rem] gap-2 items-start">
                  <div className="col-span-3 sm:col-span-1">
                    <ProdutoCombobox
                      produtos={allProducts}
                      valor={produto}
                      onChange={(p) => atualizarItem(item.chave, { id_produto: p.id_produto })}
                    />
                    {item.id_produto && (
                      <p className={`text-[11px] mt-1 ${acima ? "text-destructive" : "text-muted-foreground"}`}>
                        Disponível: {disponivel(item.id_produto)}
                      </p>
                    )}
                  </div>
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    aria-label="Quantidade"
                    placeholder="Qtd."
                    value={item.quantidade}
                    onChange={(e) => atualizarItem(item.chave, { quantidade: soDigitos(e.target.value) })}
                  />
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    aria-label="Valor unitário"
                    placeholder="Valor unit."
                    value={item.valor}
                    onChange={(e) => atualizarItem(item.chave, { valor: soDecimal(e.target.value) })}
                  />
                  <button
                    type="button"
                    aria-label="Remover item"
                    disabled={itens.length === 1}
                    onClick={() => setItens((atual) => atual.filter((i) => i.chave !== item.chave))}
                    className="h-[38px] flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-30 disabled:pointer-events-none"
                  >
                    <Trash size={16} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setItens((atual) => [
                  ...atual,
                  { chave: Math.max(...atual.map((i) => i.chave)) + 1, id_produto: null, quantidade: "1", valor: "" },
                ])
              }
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <Plus size={14} /> Adicionar produto
            </button>
          </div>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border bg-muted gap-2 sm:items-center">
          <p className="text-sm text-muted-foreground sm:mr-auto">
            Total: <span className="font-semibold text-foreground">{formatarPreco(total)}</span>
          </p>
          <Button disabled={salvando} onClick={salvar}>
            {salvando ? "Salvando..." : edicao ? "Salvar alterações" : "Registrar venda"}
          </Button>
          <Button variant="outline" disabled={salvando} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

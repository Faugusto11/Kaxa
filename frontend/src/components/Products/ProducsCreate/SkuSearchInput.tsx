import { Redacted } from "@/Context/DemoModeContext";
import { useEffect, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProductContext } from "@/Context/ProductContext";
import { acharPorSku } from "@/lib/herancaSku";
import type { ProdutoBuscaModel } from "@/model/productModel";

interface SkuSearchInputProps {
  value: string;
  onChange: (v: string) => void;
  inputClassName?: string;
  placeholder?: string;
  maxLength?: number;
  invalido?: boolean;
  // SKU completo: ao sair do campo ou escolher na busca, não a cada tecla.
  onConfirmar?: (sku: string) => void;
}

// Campo de SKU compartilhado entre o cadastro manual e o de NF-e: o usuário pode digitar o SKU à
// mão, ou clicar na lupa para pesquisar por nome ou EAN um produto já cadastrado e reaproveitar o
// SKU dele — evita criar um SKU novo para um produto que já existe (o cadastro soma a quantidade
// automaticamente ao SKU já existente, sem perguntar nada).
export function SkuSearchInput({ value, onChange, inputClassName, placeholder, maxLength, invalido, onConfirmar }: SkuSearchInputProps) {
  const { allProducts } = useProductContext();
  const existente = acharPorSku(allProducts, value);
  const [open, setOpen] = useState(false);
  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<ProdutoBuscaModel[]>([]);
  const [buscando, setBuscando] = useState(false);

  // Busca com debounce enquanto o modal está aberto e há termo digitado. Não zera "resultados" no
  // caminho vazio (o que exigiria um setState síncrono logo na entrada do efeito) — em vez disso a
  // lista exibida é derivada de "termo" no render, então um resultado antigo nunca aparece à toa.
  useEffect(() => {
    const termoLimpo = termo.trim();
    if (!open || !termoLimpo) return;
    const handle = setTimeout(() => {
      setBuscando(true);
      fetch(`/api/produtos/busca?q=${encodeURIComponent(termoLimpo)}`, { credentials: "include" })
        .then((r) => r.json())
        .then((d) => setResultados(d.produtos ?? []))
        .catch(() => setResultados([]))
        .finally(() => setBuscando(false));
    }, 300);
    return () => clearTimeout(handle);
  }, [termo, open]);

  const resultadosExibidos = termo.trim() ? resultados : [];

  function abrirBusca() {
    setTermo("");
    setOpen(true);
  }

  function escolher(produto: ProdutoBuscaModel) {
    onChange(produto.sku_produto);
    onConfirmar?.(produto.sku_produto);
    setOpen(false);
  }

  return (
    <div className="w-full">
      <div className="flex items-center gap-1.5">
        <input
          className={inputClassName}
          placeholder={placeholder}
          value={value}
          maxLength={maxLength}
          aria-invalid={invalido}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onConfirmar?.(value)}
        />
        <button
          type="button"
          onClick={abrirBusca}
          title="Buscar produto já cadastrado por nome ou EAN"
          className="shrink-0 self-stretch w-9 rounded-xl flex items-center justify-center border-[1.5px] border-border text-muted-foreground hover:text-foreground hover:border-ring/60 transition-colors"
        >
          <MagnifyingGlass size={14} />
        </button>
      </div>
      {existente && (
        <p className="mt-1 text-xs text-muted-foreground">SKU já cadastrado: a quantidade soma ao estoque.</p>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground">
              Buscar produto cadastrado
            </DialogTitle>
          </DialogHeader>
          <div className="p-4 space-y-3">
            <input
              autoFocus
              className="w-full border-[1.5px] rounded-[7px] px-3 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border"
              placeholder="Nome ou EAN do produto..."
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
            />
            <div className="max-h-[320px] overflow-y-auto -mx-1 px-1">
              {buscando && (
                <p className="text-xs text-muted-foreground px-2 py-3">Buscando...</p>
              )}
              {!buscando && termo.trim() && resultadosExibidos.length === 0 && (
                <p className="text-xs text-muted-foreground px-2 py-3">Nenhum produto encontrado.</p>
              )}
              {resultadosExibidos.map((p) => (
                <button
                  key={p.id_produto}
                  type="button"
                  onClick={() => escolher(p)}
                  className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-muted/60 transition-colors"
                >
                  <p className="text-sm font-medium text-foreground">{p.nome_produto}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                    SKU <Redacted>{p.sku_produto}</Redacted>
                    {p.gtin_produto ? ` · EAN ${p.gtin_produto}` : ""} · {p.quantidade_produto} un.
                  </p>
                </button>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SkuSearchInput;

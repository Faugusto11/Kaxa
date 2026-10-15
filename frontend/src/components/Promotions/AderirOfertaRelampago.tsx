import { useState } from "react";
import toast from "react-hot-toast";
import { Lightning, Warning } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CampanhaModel, ItemCampanhaModel } from "@/model/promocaoModel";

// Adesão a uma oferta relâmpago (LIGHTNING). Diferente das outras campanhas, o ML exige, além do
// preço, quantas unidades ficam reservadas para a oferta, dentro da faixa do convite. A oferta
// acaba sozinha quando a reserva esgota. Ver a seção 16 da referência do ML.

const formatarPreco = (valor: number | null) =>
  valor === null ? "—" : valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const lerNumero = (texto: string) => (texto.trim() ? Number(texto.replace(",", ".")) : null);

const inputBase =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border";

// Teto da reserva: o menor entre o máximo do convite e o que o anúncio tem disponível.
const tetoReserva = (item: ItemCampanhaModel) => {
  const tetos = [item.estoque_maximo, item.quantidade_anunciada].filter((v): v is number => v !== null);
  return tetos.length ? Math.min(...tetos) : null;
};

const AderirOfertaRelampago = ({
  campanha,
  item,
  aberto,
  onFechar,
  onAderido,
}: {
  campanha: CampanhaModel;
  item: ItemCampanhaModel;
  aberto: boolean;
  onFechar: () => void;
  onAderido: () => void;
}) => {
  const teto = tetoReserva(item);
  const [preco, setPreco] = useState(item.preco_sugerido !== null ? item.preco_sugerido.toFixed(2).replace(".", ",") : "");
  const [estoque, setEstoque] = useState(item.estoque_minimo !== null ? String(item.estoque_minimo) : "");
  const [enviando, setEnviando] = useState(false);

  const precoDigitado = lerNumero(preco);
  const estoqueDigitado = estoque.trim() ? Number(estoque) : null;

  const precoForaDaFaixa =
    precoDigitado !== null &&
    ((item.preco_minimo !== null && precoDigitado < item.preco_minimo) ||
      (item.preco_maximo !== null && precoDigitado > item.preco_maximo));
  const estoqueForaDaFaixa =
    estoqueDigitado !== null &&
    (!Number.isInteger(estoqueDigitado) ||
      estoqueDigitado < Math.max(1, item.estoque_minimo ?? 1) ||
      (teto !== null && estoqueDigitado > teto));
  // Convite que pede mais unidades do que o anúncio tem: não há reserva possível.
  const semEstoqueSuficiente = item.estoque_minimo !== null && teto !== null && teto < item.estoque_minimo;

  const lucroUnidade = precoDigitado !== null && item.custo !== null ? precoDigitado - item.custo : null;
  const abaixoDoCusto = lucroUnidade !== null && lucroUnidade < 0;

  const podeEnviar =
    !enviando && !semEstoqueSuficiente &&
    precoDigitado !== null && precoDigitado > 0 && !precoForaDaFaixa &&
    estoqueDigitado !== null && !estoqueForaDaFaixa;

  async function aderir() {
    setEnviando(true);
    try {
      const res = await fetch(
        `/api/promocoes/itens/${item.codigo_item_ml}/campanhas/${encodeURIComponent(campanha.codigo)}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: campanha.tipo,
            preco_promocional: precoDigitado,
            estoque: estoqueDigitado,
            // O aviso de prejuízo já está na tela; aderir com ele visível é a confirmação.
            confirmar_margem_negativa: abaixoDoCusto,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.details?.message || data.error || "Erro no Mercado Livre.");
      toast.success("Anúncio incluído na oferta relâmpago.");
      onAderido();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao aderir.");
    } finally {
      setEnviando(false);
    }
  }

  const faixaEstoque =
    item.estoque_minimo !== null && teto !== null
      ? `De ${item.estoque_minimo} a ${teto} unidades`
      : teto !== null
        ? `Até ${teto} unidades`
        : null;

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!v && !enviando) onFechar(); }}>
      <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Lightning size={18} className="text-primary" weight="fill" />
            Oferta relâmpago
          </DialogTitle>
          <p className="text-sm text-muted-foreground truncate mt-1" title={item.titulo_anuncio ?? undefined}>
            {item.titulo_anuncio ?? item.codigo_item_ml}
          </p>
        </DialogHeader>

        <div className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-muted/50 px-4 py-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Preço atual</p>
              <p className="text-sm font-semibold text-foreground">{formatarPreco(item.preco_original)}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/50 px-4 py-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Custo</p>
              <p className="text-sm font-semibold text-foreground">{formatarPreco(item.custo)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Preço da oferta
              </Label>
              <input
                type="text"
                inputMode="decimal"
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                placeholder="0,00"
                className={`${inputBase} ${precoForaDaFaixa ? "border-destructive" : ""}`}
              />
              {(item.preco_minimo !== null || item.preco_maximo !== null) && (
                <p className={`text-[11px] ${precoForaDaFaixa ? "text-destructive" : "text-muted-foreground"}`}>
                  {formatarPreco(item.preco_minimo)} a {formatarPreco(item.preco_maximo)}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Unidades reservadas
              </Label>
              <input
                type="number"
                inputMode="numeric"
                min={item.estoque_minimo ?? 1}
                max={teto ?? undefined}
                step={1}
                value={estoque}
                onChange={(e) => setEstoque(e.target.value)}
                className={`${inputBase} ${estoqueForaDaFaixa ? "border-destructive" : ""}`}
              />
              {faixaEstoque && (
                <p className={`text-[11px] ${estoqueForaDaFaixa ? "text-destructive" : "text-muted-foreground"}`}>
                  {faixaEstoque}
                </p>
              )}
            </div>
          </div>

          {lucroUnidade !== null && (
            <div className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5 text-sm">
              <span className="text-muted-foreground">Margem por unidade</span>
              <span className={abaixoDoCusto ? "font-semibold text-destructive" : "font-semibold text-primary"}>
                {formatarPreco(lucroUnidade)}
                {precoDigitado ? ` (${((lucroUnidade / precoDigitado) * 100).toFixed(0)}%)` : ""}
              </span>
            </div>
          )}

          {semEstoqueSuficiente ? (
            <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3">
              <Warning size={16} className="text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-destructive font-medium">
                A oferta pede no mínimo {item.estoque_minimo} unidades e o anúncio tem {teto}.
              </p>
            </div>
          ) : abaixoDoCusto ? (
            <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3">
              <Warning size={16} className="text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-destructive font-medium">Preço abaixo do custo: cada venda dá prejuízo.</p>
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">A oferta termina quando as unidades reservadas acabarem.</p>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
          <Button onClick={aderir} disabled={!podeEnviar} variant={abaixoDoCusto ? "destructive" : "default"}>
            {enviando ? "Aderindo..." : abaixoDoCusto ? "Aderir mesmo assim" : "Aderir"}
          </Button>
          <Button variant="outline" onClick={onFechar} disabled={enviando}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AderirOfertaRelampago;

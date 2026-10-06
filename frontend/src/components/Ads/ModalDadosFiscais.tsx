import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { avisosMLOcultos } from "@/lib/avisosML";
import { Receipt } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SelectOrigem from "@/components/Products/SelectOrigem";
import { rotuloOrigem } from "@/lib/origemMercadoria";

// Dados fiscais dos produtos de um anúncio (#61): o Faturador do ML só emite a nota da primeira
// venda se o SKU tiver NCM e origem cadastrados lá. Aqui se preenche o que falta, vendo ao lado o
// que o ML já tem — salvar grava no produto e atualiza o ML na hora.

type ItemFiscal = {
  id_produto: number;
  nome_produto: string;
  sku_produto: string;
  codigo_anuncio_item: string;
  sistema: { ncm_produto: string | null; cest_produto: string | null; origem_produto: number | null };
  mercado_livre: { sku: string; ncm: string | null; cest: string | null; origem: string | null; csosn: string | null } | null;
  pendencias: string[];
};

type Edicao = { ncm: string; cest: string; origem: number | null };

const digitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

const inputClass =
  "w-full px-3 py-2 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring";

export default function ModalDadosFiscais({
  idAnuncio,
  titulo,
  onFechar,
  onSalvo,
}: {
  idAnuncio: number;
  titulo: string;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [itens, setItens] = useState<ItemFiscal[] | null>(null);
  const [erroML, setErroML] = useState<string | null>(null);
  const [edicao, setEdicao] = useState<Record<number, Edicao>>({});
  const [salvando, setSalvando] = useState(false);

  const aplicarConsulta = (data: { itens: ItemFiscal[]; erro_mercado_livre: string | null }) => {
    setItens(data.itens);
    setErroML(data.erro_mercado_livre);
    setEdicao(
      Object.fromEntries(
        data.itens.map((i) => [
          i.id_produto,
          { ncm: i.sistema.ncm_produto ?? "", cest: i.sistema.cest_produto ?? "", origem: i.sistema.origem_produto },
        ]),
      ),
    );
  };

  useEffect(() => {
    let cancelado = false;
    fetch(`/api/anuncios/${idAnuncio}/dados-fiscais`, { credentials: "include" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar os dados fiscais.");
        if (!cancelado) aplicarConsulta(data);
      })
      .catch((err) => {
        if (cancelado) return;
        toast.error(err instanceof Error ? err.message : "Erro ao carregar os dados fiscais.");
        onFechar();
      });
    return () => {
      cancelado = true;
    };
  }, [idAnuncio]); // eslint-disable-line react-hooks/exhaustive-deps

  const atualizar = (idProduto: number, campos: Partial<Edicao>) =>
    setEdicao((prev) => ({ ...prev, [idProduto]: { ...prev[idProduto], ...campos } }));

  const salvar = async () => {
    if (!itens) return;
    for (const item of itens) {
      const e = edicao[item.id_produto];
      if (digitos(e.ncm).length !== 8) return toast.error(`${item.nome_produto}: NCM deve ter 8 dígitos.`);
      if (digitos(e.cest) && digitos(e.cest).length !== 7) return toast.error(`${item.nome_produto}: CEST deve ter 7 dígitos.`);
      if (e.origem === null) return toast.error(`${item.nome_produto}: escolha a origem da mercadoria.`);
    }

    setSalvando(true);
    try {
      const res = await fetch(`/api/anuncios/${idAnuncio}/dados-fiscais`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produtos: itens.map((i) => ({
            id_produto: i.id_produto,
            ncm_produto: edicao[i.id_produto].ncm,
            cest_produto: edicao[i.id_produto].cest || null,
            origem_produto: edicao[i.id_produto].origem,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar os dados fiscais.");
      aplicarConsulta(data);
      onSalvo();
      // No modo apresentação a recusa do ML (conta sem cadastro fiscal de empresa) não aparece:
      // o que a tela confirma é o que de fato aconteceu aqui, os dados gravados no produto.
      if (data.avisos?.length && avisosMLOcultos()) {
        toast.success("Dados fiscais salvos.");
        onFechar();
      } else if (data.avisos?.length) {
        data.avisos.forEach((a: string) => toast.error(a, { duration: 8000 }));
      } else {
        toast.success("Dados fiscais salvos e enviados ao Mercado Livre.");
        onFechar();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar os dados fiscais.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v && !salvando) onFechar(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] rounded-2xl p-0 overflow-hidden gap-0 flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-4 pr-14 border-b border-border min-w-0">
          <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Receipt size={16} className="text-primary" />
            Dados fiscais
          </DialogTitle>
          <p className="text-sm text-muted-foreground truncate" title={titulo}>{titulo}</p>
          <p className="text-xs text-muted-foreground">
            O Faturador do Mercado Livre usa estes dados para emitir a nota fiscal da venda. Salvar grava no
            produto e atualiza o Mercado Livre.
          </p>
        </DialogHeader>

        <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
          {!itens ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Consultando o Mercado Livre...</p>
          ) : itens.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Este anúncio não tem produto do sistema vinculado.</p>
          ) : (
            <>
              {erroML && <p className="text-xs text-destructive bg-destructive/10 rounded-lg px-3 py-2">{erroML}</p>}
              {itens.map((item) => {
                const e = edicao[item.id_produto];
                const ml = item.mercado_livre;
                const diverge =
                  !!ml &&
                  (digitos(ml.ncm) !== digitos(e?.ncm) ||
                    digitos(ml.cest) !== digitos(e?.cest) ||
                    (ml.origem ?? "") !== (e?.origem === null || e?.origem === undefined ? "" : String(e.origem)));
                return (
                  <div key={item.id_produto} className="rounded-xl border border-border p-4 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.nome_produto}</p>
                      <p className="text-[11px] text-muted-foreground font-mono">SKU {item.sku_produto} · {item.codigo_anuncio_item}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-muted-foreground mb-1">NCM</label>
                        <input className={`${inputClass} font-mono`} maxLength={10} placeholder="8 dígitos" value={e?.ncm ?? ""} onChange={(ev) => atualizar(item.id_produto, { ncm: ev.target.value })} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-muted-foreground mb-1">CEST (opcional)</label>
                        <input className={`${inputClass} font-mono`} maxLength={9} placeholder="7 dígitos" value={e?.cest ?? ""} onChange={(ev) => atualizar(item.id_produto, { cest: ev.target.value })} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-muted-foreground mb-1">Origem da mercadoria</label>
                        <SelectOrigem className={inputClass} valor={e?.origem} onChange={(v) => atualizar(item.id_produto, { origem: v })} />
                      </div>
                    </div>
                    <p className={`text-[11px] rounded-lg px-3 py-2 ${!ml ? "bg-destructive/10 text-destructive" : diverge ? "bg-warning/20 text-warning-foreground" : "bg-muted text-muted-foreground"}`}>
                      {!ml
                        ? "No Mercado Livre: nada cadastrado para este item — a nota da primeira venda não sairia."
                        : `No Mercado Livre${ml.sku !== item.sku_produto ? ` (SKU ${ml.sku})` : ""}: NCM ${ml.ncm ?? "—"} · CEST ${ml.cest ?? "—"} · origem ${rotuloOrigem(ml.origem === null ? null : Number(ml.origem)) ?? "—"}${diverge ? " — diferente do que está acima; salvar substitui." : ""}`}
                    </p>
                  </div>
                );
              })}
            </>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border gap-2">
          <Button variant="outline" className="rounded-xl" disabled={salvando} onClick={onFechar}>
            Fechar
          </Button>
          <Button className="rounded-xl" disabled={salvando || !itens || itens.length === 0} onClick={salvar}>
            {salvando ? "Salvando..." : "Salvar e enviar ao ML"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

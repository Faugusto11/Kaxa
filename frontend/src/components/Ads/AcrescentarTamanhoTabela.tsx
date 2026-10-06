import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ArrowClockwise, CaretDown, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { GradeAnuncioModel, ModeloGradeModel } from "@/model/anuncioModel";

interface Props {
  aberto: boolean;
  codigoGrade: string;
  nomeGrade: string;
  idsProdutos: number[];
  tamanhoInicial: string;
  onFechar: () => void;
  // Tabela relida do ML depois de acrescentar, e o tamanho criado (para já selecionar a linha).
  onAcrescentado: (grade: GradeAnuncioModel, tamanho: string) => void;
}

const inputClasse =
  "w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring";

// Acrescenta um tamanho a uma tabela de medidas da conta. Modal sobre a edição do anúncio para não
// perder o que está sendo editado. As colunas vêm da ficha do domínio no gênero da própria tabela.
const AcrescentarTamanhoTabela = ({ aberto, codigoGrade, nomeGrade, idsProdutos, tamanhoInicial, onFechar, onAcrescentado }: Props) => {
  const [modelo, setModelo] = useState<ModeloGradeModel | null>(null);
  const [erroModelo, setErroModelo] = useState<string | null>(null);
  const [tamanho, setTamanho] = useState(tamanhoInicial);
  const [medidas, setMedidas] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [mostrarOpcionais, setMostrarOpcionais] = useState(false);

  const chaveIds = idsProdutos.join(",");
  useEffect(() => {
    if (!aberto) return;
    let cancelado = false;
    fetch(`/api/anuncios/tabelas-medidas/${codigoGrade}/modelo-linha?ids=${chaveIds}`, { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Erro ao ler o formato da tabela.");
        if (!cancelado) { setModelo(d.modelo as ModeloGradeModel); setErroModelo(null); }
      })
      .catch((e) => { if (!cancelado) setErroModelo(e instanceof Error ? e.message : "Erro ao ler o formato da tabela."); });
    return () => { cancelado = true; };
  }, [aberto, codigoGrade, chaveIds]);

  async function salvar() {
    if (!tamanho.trim()) { toast.error("Informe o tamanho."); return; }
    const faltando = (modelo?.colunas_medida ?? []).filter((c) => c.obrigatorio && !(medidas[c.codigo_atributo_ml] ?? "").trim());
    if (faltando.length > 0) { toast.error(`Preencha: ${faltando.map((c) => c.rotulo).join(", ")}.`); return; }

    setSalvando(true);
    try {
      const res = await fetch(`/api/anuncios/tabelas-medidas/${codigoGrade}/linhas`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids_produtos: idsProdutos, tamanho: tamanho.trim(), medidas }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao acrescentar o tamanho.");
      toast.success(`Tamanho ${tamanho.trim()} acrescentado à tabela.`);
      onAcrescentado(data as GradeAnuncioModel, tamanho.trim());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao acrescentar o tamanho.");
    } finally {
      setSalvando(false);
    }
  }

  // À mostra só o que o ML recusa se faltar: o tamanho e as medidas obrigatórias. O resto (as
  // outras medidas e as colunas de lista, que já caem no próprio tamanho quando ficam em branco)
  // vai num bloco recolhível — a ficha do domínio traz dezenas de colunas e listá-las todas
  // escondia os dois campos que importam.
  const colunasObrigatorias = (modelo?.colunas_medida ?? []).filter((c) => c.obrigatorio);
  const colunasOpcionais = (modelo?.colunas_medida ?? []).filter((c) => !c.obrigatorio);
  const totalOpcionais = colunasOpcionais.length + (modelo?.colunas_lista.length ?? 0);

  const campoMedida = (c: (typeof colunasObrigatorias)[number]) => (
    <div key={c.codigo_atributo_ml} className="flex flex-col gap-1">
      <label className="text-[10px] font-semibold text-muted-foreground uppercase leading-tight">
        {c.rotulo}{c.unidade ? ` (${c.unidade})` : ""}
        {c.obrigatorio && <span className="text-destructive"> *</span>}
      </label>
      <input
        type="number"
        min={0}
        step="0.1"
        value={medidas[c.codigo_atributo_ml] ?? ""}
        onChange={(e) => setMedidas((prev) => ({ ...prev, [c.codigo_atributo_ml]: e.target.value }))}
        className={inputClasse}
      />
    </div>
  );

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && !salvando && onFechar()}>
      <DialogContent className="sm:max-w-2xl rounded-2xl p-0 overflow-hidden gap-0 flex flex-col max-h-[90vh]" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-base font-semibold">Acrescentar tamanho à tabela</DialogTitle>
          <DialogDescription className="text-xs">
            {nomeGrade} — vale para todos os anúncios que usam esta tabela.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          <p className="flex items-start gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
            <WarningCircle size={14} weight="fill" className="flex-shrink-0 mt-px" />
            O Mercado Livre não deixa apagar um tamanho nem trocar o nome dele depois. As medidas dá para corrigir, mas
            não podem repetir as de outro tamanho da tabela.
          </p>

          {erroModelo ? (
            <p className="text-sm text-destructive">{erroModelo}</p>
          ) : !modelo ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-6"><ArrowClockwise className="animate-spin" size={14} /> Lendo o formato da tabela...</div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase">
                    {modelo.coluna_tamanho?.rotulo ?? "Tamanho"} <span className="text-destructive">*</span>
                  </label>
                  <input value={tamanho} onChange={(e) => setTamanho(e.target.value)} className={inputClasse} placeholder="Ex.: GG, 44" />
                </div>
                {colunasObrigatorias.map(campoMedida)}
              </div>

              {totalOpcionais > 0 && (
                <div className="border border-border rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMostrarOpcionais((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-foreground/80 hover:bg-muted rounded-lg"
                  >
                    <span>Opcionais ({totalOpcionais})</span>
                    <CaretDown size={14} className={`transition-transform ${mostrarOpcionais ? "rotate-180" : ""}`} />
                  </button>
                  {mostrarOpcionais && (
                    <div className="px-3 pb-3 pt-1 space-y-3">
                      {modelo.colunas_lista.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {modelo.colunas_lista.map((c) => (
                            <div key={c.codigo_atributo_ml} className="flex flex-col gap-1">
                              <label className="text-[10px] font-semibold text-muted-foreground uppercase">{c.rotulo}</label>
                              <select
                                value={medidas[c.codigo_atributo_ml] ?? ""}
                                onChange={(e) => setMedidas((prev) => ({ ...prev, [c.codigo_atributo_ml]: e.target.value }))}
                                className={inputClasse}
                              >
                                <option value="">Igual ao tamanho (se existir na lista)</option>
                                {c.valores.map((v) => <option key={v} value={v}>{v}</option>)}
                              </select>
                            </div>
                          ))}
                        </div>
                      )}
                      {colunasOpcionais.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{colunasOpcionais.map(campoMedida)}</div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-between sm:justify-between gap-2">
          <Button variant="ghost" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando || !modelo}>
            {salvando ? "Acrescentando..." : "Acrescentar tamanho"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AcrescentarTamanhoTabela;

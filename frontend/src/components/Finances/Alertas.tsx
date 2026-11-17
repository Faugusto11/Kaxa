import { useState } from "react";
import toast from "react-hot-toast";
import { PencilSimple, Plus, Target, Trash, TrendDown, TrendUp } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import { CLASSE_CAMPO, CLASSE_ROTULO, SEM_SPINNER } from "@/components/ui/form-styles";
import { useConfirmar } from "@/Context/ConfirmacaoContext";
import { cn } from "@/lib/utils";
import { INDICADORES, arredondarSugestao, formatarIndicador } from "@/lib/indicadores";
import { ROTULO_JANELA, descreverAlerta, janelaAvaliada } from "@/lib/alertas";
import type {
  AlertaModel,
  CondicaoAlerta,
  DadosAlertaModel,
  JanelaAlerta,
  ValoresJanelasModel,
} from "@/model/alertaModel";

export type RascunhoAlerta = DadosAlertaModel & { id?: number };

const CONDICOES: { valor: CondicaoAlerta; icone: typeof Target; rotulo: string; dica: string }[] = [
  { valor: "meta", icone: Target, rotulo: "Atingir", dica: "Meta: mostra o progresso no card e uma linha no gráfico." },
  { valor: "acima", icone: TrendUp, rotulo: "Passar de", dica: "Teto: avisa quando o valor for ultrapassado." },
  { valor: "abaixo", icone: TrendDown, rotulo: "Cair abaixo de", dica: "Piso: avisa quando o valor ficar abaixo." },
];

const MODELOS: { rotulo: string; dados: Partial<RascunhoAlerta> }[] = [
  // O teto do MEI é o usuário quem informa: o modelo traz só a forma do alerta e deixa o valor vazio.
  {
    rotulo: "Limite do MEI",
    dados: { nome: "Limite do MEI", indicador: "faturamento", valor: Number.NaN, condicao: "acima", janela: "ano", aviso_percentual: 80 },
  },
  { rotulo: "Meta de faturamento do mês", dados: { nome: null, indicador: "faturamento", valor: 8000, condicao: "meta", janela: "mes" } },
  { rotulo: "Dia sem vendas", dados: { nome: "Dia sem vendas", indicador: "vendas", valor: 1, condicao: "abaixo", janela: "dia" } },
];

const IconeCondicao = ({ alerta }: { alerta: DadosAlertaModel }) => {
  const Icone = alerta.condicao === "meta" ? Target : alerta.condicao === "abaixo" ? TrendDown : TrendUp;
  return <Icone size={16} />;
};

export function ModalListaAlertas({
  aberto,
  onOpenChange,
  alertas,
  onEditar,
  onNovo,
  onExcluido,
}: {
  aberto: boolean;
  onOpenChange: (aberto: boolean) => void;
  alertas: AlertaModel[];
  onEditar: (alerta: AlertaModel) => void;
  onNovo: () => void;
  onExcluido: () => void;
}) {
  const confirmar = useConfirmar();

  const excluir = async (alerta: AlertaModel) => {
    const ok = await confirmar({
      titulo: "Excluir alerta",
      mensagem: descreverAlerta(alerta),
      rotuloConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/alertas/${alerta.id}`, { method: "DELETE", credentials: "include" });
    if (!res.ok) return toast.error("Não foi possível excluir o alerta.");
    onExcluido();
  };

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent tamanho="medio" className="rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-base font-semibold text-foreground">Alertas</DialogTitle>
          <p className="text-xs text-muted-foreground">Botão direito no gráfico cria um alerta no ponto clicado.</p>
        </DialogHeader>
        <ul className="divide-y divide-border px-6 max-h-[50vh] overflow-y-auto">
          {alertas.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">Nenhum alerta ainda.</li>}
          {alertas.map((alerta) => (
            <li key={alerta.id} className="flex items-center gap-3 py-3 text-sm">
              <span
                className={cn(
                  "size-8 rounded-lg flex items-center justify-center shrink-0",
                  alerta.disparado ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground",
                )}
                title={alerta.disparado ? "Disparado" : undefined}
              >
                <IconeCondicao alerta={alerta} />
              </span>
              <span className="flex-1 leading-snug">{descreverAlerta(alerta)}</span>
              <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => onEditar(alerta)}>
                <PencilSimple size={15} />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                title="Excluir"
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={() => excluir(alerta)}
              >
                <Trash size={15} />
              </Button>
            </li>
          ))}
        </ul>
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted sm:justify-start">
          <Button onClick={onNovo}>
            <Plus size={15} /> Novo alerta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ModalFormAlerta({
  rascunho: inicial,
  valores,
  onFechar,
  onSalvo,
}: {
  rascunho: RascunhoAlerta;
  valores: ValoresJanelasModel | null;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [r, setR] = useState<RascunhoAlerta>(inicial);
  const [salvando, setSalvando] = useState(false);
  const meta = r.condicao === "meta";
  const agora = valores?.[janelaAvaliada(r)]?.[r.indicador] ?? 0;
  const sinal = r.condicao === "abaixo" ? -1 : 1;
  const atualizar = (parcial: Partial<RascunhoAlerta>) =>
    setR((atual) => {
      const novo = { ...atual, ...parcial };
      // Meta é por dia ou por mês; ao virar meta, uma janela anual cai para o mês.
      if (novo.condicao === "meta" && novo.janela === "ano") novo.janela = "mes";
      return novo;
    });

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(r.valor > 0)) return toast.error("Informe um valor maior que zero.");
    setSalvando(true);
    try {
      const res = await fetch(r.id ? `/api/alertas/${r.id}` : "/api/alertas", {
        method: r.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(r),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(dados.error ?? "Não foi possível salvar o alerta.");
      toast.success("Alerta salvo.");
      onSalvo();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar o alerta.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
        <form onSubmit={salvar}>
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground">{r.id ? "Editar alerta" : "Novo alerta"}</DialogTitle>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4 max-h-[65vh] overflow-y-auto">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground mr-0.5">Modelos</span>
              {MODELOS.map((m) => (
                <button
                  key={m.rotulo}
                  type="button"
                  onClick={() => atualizar({ aviso_percentual: 100, ...m.dados })}
                  className="px-2.5 py-1 rounded-full border border-border hover:bg-muted cursor-pointer"
                >
                  {m.rotulo}
                </button>
              ))}
            </div>

            <label className="block space-y-1.5">
              <span className={CLASSE_ROTULO}>Indicador</span>
              <select
                value={r.indicador}
                onChange={(e) => atualizar({ indicador: e.target.value as RascunhoAlerta["indicador"] })}
                className={CLASSE_CAMPO}
              >
                {INDICADORES.map((i) => (
                  <option key={i.chave} value={i.chave}>
                    {i.rotulo}
                  </option>
                ))}
              </select>
              <span className="block text-[11px] text-muted-foreground">
                Agora: <b className="font-semibold text-foreground tabular-nums">{formatarIndicador(r.indicador, agora)}</b>{" "}
                {ROTULO_JANELA[janelaAvaliada(r)]}
              </span>
            </label>

            <div className="space-y-1.5">
              <span className={CLASSE_ROTULO}>Condição</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup">
                {CONDICOES.map((c) => (
                  <button
                    key={c.valor}
                    type="button"
                    role="radio"
                    aria-checked={r.condicao === c.valor}
                    onClick={() => atualizar({ condicao: c.valor })}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-medium cursor-pointer transition-colors",
                      r.condicao === c.valor
                        ? "border-primary bg-primary-soft text-primary-soft-foreground"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    <c.icone size={20} />
                    {c.rotulo}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">{CONDICOES.find((c) => c.valor === r.condicao)?.dica}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className={CLASSE_ROTULO}>Valor</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={Number.isFinite(r.valor) ? r.valor : ""}
                  onChange={(e) => atualizar({ valor: Number(e.target.value) })}
                  className={cn(CLASSE_CAMPO, SEM_SPINNER, "tabular-nums")}
                />
              </label>
              <div className="space-y-1.5">
                <span className={cn(CLASSE_ROTULO, "block")}>{meta ? "Por" : "Contando"}</span>
                <SeletorSegmentado<JanelaAlerta>
                  valor={r.janela}
                  onChange={(janela) => atualizar({ janela })}
                  opcoes={[
                    { valor: "dia", rotulo: "Dia" },
                    { valor: "mes", rotulo: "Mês" },
                    ...(meta ? [] : [{ valor: "ano" as const, rotulo: "Ano" }]),
                  ]}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 -mt-2">
              {[10, 25, 50].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => atualizar({ valor: arredondarSugestao(agora * (1 + (sinal * p) / 100)) || 1 })}
                  className="px-2 py-0.5 rounded-md bg-muted text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer tabular-nums"
                >
                  {sinal > 0 ? "+" : "−"}
                  {p}%
                </button>
              ))}
              <span className="text-[11px] text-muted-foreground">sobre o atual</span>
            </div>

            {r.condicao === "acima" && (
              <label className="block space-y-1.5">
                <span className={CLASSE_ROTULO}>Avisar antes, ao chegar em</span>
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={r.aviso_percentual}
                    onChange={(e) => atualizar({ aviso_percentual: Number(e.target.value) })}
                    className={cn(CLASSE_CAMPO, SEM_SPINNER, "w-24 tabular-nums")}
                  />
                  <span className="text-sm text-muted-foreground">% do valor</span>
                </span>
              </label>
            )}

            <label className="block space-y-1.5">
              <span className={CLASSE_ROTULO}>
                Nome <span className="normal-case font-normal">(opcional)</span>
              </span>
              <input
                value={r.nome ?? ""}
                maxLength={80}
                onChange={(e) => atualizar({ nome: e.target.value || null })}
                placeholder="Ex.: Limite do MEI"
                className={CLASSE_CAMPO}
              />
            </label>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted sm:justify-start gap-2">
            <Button type="submit" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

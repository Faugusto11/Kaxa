import { useState } from "react";
import toast from "react-hot-toast";
import { MagnifyingGlass, PencilSimple, Plus, Target, Trash, TrendDown, TrendUp, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import { CLASSE_CAMPO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import { useConfirmar } from "@/Context/ConfirmacaoContext";
import { cn } from "@/lib/utils";
import { normalizar } from "@/lib/texto";
import { INDICADORES, arredondarSugestao, formatarIndicador } from "@/lib/indicadores";
import { ROTULO_JANELA, descreverAlerta, janelaAvaliada, precisaDeAtencao, situacaoAlerta } from "@/lib/alertas";
import type {
  AlertaModel,
  CondicaoAlerta,
  DadosAlertaModel,
  JanelaAlerta,
  ValoresJanelasModel,
} from "@/model/alertaModel";
import { CampoNumero } from "@/components/ui/campo-numero";

export type RascunhoAlerta = DadosAlertaModel & { id?: number };

// O que a lista mostra: tudo, só os disparados (faixa de atenção) ou um só (id, vindo da notificação).
export type RecorteAlertas = "todos" | "disparados" | number;

const CONDICOES: { valor: CondicaoAlerta; icone: typeof Target; rotulo: string; dica: string }[] = [
  { valor: "meta", icone: Target, rotulo: "Atingir", dica: "Meta: mostra o progresso no card e uma linha no gráfico." },
  { valor: "acima", icone: TrendUp, rotulo: "Passar de", dica: "Teto: avisa quando o valor for ultrapassado." },
  { valor: "abaixo", icone: TrendDown, rotulo: "Cair abaixo de", dica: "Piso: avisa quando o valor ficar abaixo." },
];

const IconeCondicao = ({ alerta }: { alerta: DadosAlertaModel }) => {
  const Icone = alerta.condicao === "meta" ? Target : alerta.condicao === "abaixo" ? TrendDown : TrendUp;
  return <Icone size={16} />;
};

const LinhaAlerta = ({ alerta, onEditar, onExcluir }: { alerta: AlertaModel; onEditar: () => void; onExcluir: () => void }) => {
  const situacao = situacaoAlerta(alerta);
  const bom = alerta.condicao === "meta";
  return (
    <li className="flex items-center gap-3 py-3 text-sm">
      <span
        className={cn(
          "size-8 rounded-lg flex items-center justify-center shrink-0",
          !situacao.ativo
            ? "bg-muted text-muted-foreground"
            : bom
              ? "bg-primary-soft text-primary-soft-foreground"
              : "bg-warning text-warning-foreground",
        )}
      >
        <IconeCondicao alerta={alerta} />
      </span>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="leading-snug break-words">{descreverAlerta(alerta)}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          <span className={cn("font-semibold", !situacao.ativo ? "text-foreground" : bom ? "text-primary" : "text-warning-foreground")}>
            {situacao.rotulo}
          </span>
          {" · "}
          {situacao.detalhe}
        </p>
        {situacao.porcento !== null && (
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className={cn("h-full rounded-full", situacao.ativo && !bom ? "bg-warning-foreground" : "bg-primary")}
              style={{ width: `${Math.min(100, situacao.porcento)}%` }}
            />
          </div>
        )}
      </div>
      <Button variant="ghost" size="icon-sm" title="Editar" onClick={onEditar}>
        <PencilSimple size={15} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        title="Excluir"
        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        onClick={onExcluir}
      >
        <Trash size={15} />
      </Button>
    </li>
  );
};

// À parte do modal: some junto com ele, e a busca nasce vazia a cada abertura.
const ListaAlertas = ({
  alertas,
  recorte,
  onEditar,
  onExcluir,
}: {
  alertas: AlertaModel[];
  recorte: RecorteAlertas;
  onEditar: (alerta: AlertaModel) => void;
  onExcluir: (alerta: AlertaModel) => void;
}) => {
  const [busca, setBusca] = useState("");
  const termo = normalizar(busca.trim());
  const visiveis = alertas.filter((a) => {
    if (typeof recorte === "number") return a.id === recorte;
    if (recorte === "disparados" && !precisaDeAtencao(a)) return false;
    return normalizar(`${descreverAlerta(a)} ${situacaoAlerta(a).rotulo}`).includes(termo);
  });
  const vazio =
    typeof recorte === "number"
      ? "Este alerta foi excluído."
      : termo
        ? "Nenhum alerta encontrado."
        : recorte === "disparados"
          ? "Nenhum alerta disparado."
          : "Nenhum alerta ainda.";

  return (
    <>
      {typeof recorte !== "number" && alertas.length > 0 && (
        <div className="shrink-0 px-6 pt-4 pb-2">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar alerta..."
              className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
            {busca && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setBusca("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}
      <ul className="divide-y divide-border px-6 py-1">
        {visiveis.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">{vazio}</li>}
        {visiveis.map((alerta) => (
          <LinhaAlerta key={alerta.id} alerta={alerta} onEditar={() => onEditar(alerta)} onExcluir={() => onExcluir(alerta)} />
        ))}
      </ul>
    </>
  );
};

export function ModalListaAlertas({
  onFechar,
  alertas,
  recorte,
  onVerTodos,
  onEditar,
  onNovo,
  onExcluido,
}: {
  onFechar: () => void;
  alertas: AlertaModel[];
  recorte: RecorteAlertas;
  onVerTodos: () => void;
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
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent tamanho="medio" className="rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-base font-semibold text-foreground">
            {recorte === "todos" ? "Alertas" : recorte === "disparados" ? "Alertas disparados" : "Alerta"}
          </DialogTitle>
          {recorte === "todos" && (
            <p className="text-xs text-muted-foreground">Botão direito no gráfico cria um alerta no ponto clicado.</p>
          )}
        </DialogHeader>
        <ListaAlertas key={recorte} alertas={alertas} recorte={recorte} onEditar={onEditar} onExcluir={excluir} />
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted sm:justify-start">
          <Button onClick={onNovo}>
            <Plus size={15} /> Novo alerta
          </Button>
          {recorte !== "todos" && (
            <Button variant="outline" onClick={onVerTodos}>
              Ver todos
            </Button>
          )}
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
    if (r.condicao === "acima" && !(r.aviso_percentual >= 1 && r.aviso_percentual <= 100))
      return toast.error("O aviso antecipado vai de 1% a 100%.");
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

          <div className="px-6 py-5 space-y-4">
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
                <CampoNumero
                  required
                  casas={2}
                  valor={r.valor}
                  onValor={(valor) => atualizar({ valor })}
                  className={cn(CLASSE_CAMPO, "tabular-nums")}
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
                  <CampoNumero
                    valor={r.aviso_percentual}
                    onValor={(aviso_percentual) => atualizar({ aviso_percentual })}
                    className={cn(CLASSE_CAMPO, "w-24 tabular-nums")}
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

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bell, BellRinging, CaretUp, Info, LockSimple, ShoppingBag } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useNotificacoes } from "@/Context/NotificacoesContext";
import { GRUPOS_NOTIFICACAO, POR_DIVISAO, tempoRelativo } from "@/lib/notificacoes";
import type { GrupoNotificacao, NotificacaoModel } from "@/model/notificacaoModel";
import { IconeNotificacao } from "./IconeNotificacao";

const DIVISOES: Record<GrupoNotificacao, { rotulo: string; icone: typeof Bell; mais: string }> = {
  alertas: { rotulo: "Alertas", icone: BellRinging, mais: "Ver alertas" },
  vendas: { rotulo: "Vendas", icone: ShoppingBag, mais: "Ver todas na aba Vendas" },
  geral: { rotulo: "Geral", icone: Info, mais: "Ver todas" },
};

// "AAAA-MM-DD" no fuso local, para o filtro de período da aba Vendas.
const diaLocal = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function SinoNotificacoes() {
  const navigate = useNavigate();
  const { divisoes, naoLidas, marcarLida, marcarTodas, setPainelAberto } = useNotificacoes();
  const [aberto, setAberto] = useState(false);
  const [fechadas, setFechadas] = useState<Set<GrupoNotificacao>>(new Set());
  const totalNaoLidas = GRUPOS_NOTIFICACAO.reduce((s, g) => s + (naoLidas[g] ?? 0), 0);
  const algumaNotificacao = GRUPOS_NOTIFICACAO.some((g) => divisoes[g].total > 0);

  const alternar = (v: boolean) => {
    setAberto(v);
    setPainelAberto(v);
  };

  const abrir = (n: NotificacaoModel) => {
    marcarLida(n);
    alternar(false);
    if (n.link) navigate(n.link);
  };

  const verMais = (grupo: GrupoNotificacao) => {
    alternar(false);
    if (grupo === "alertas") return navigate("/financeiro?alertas=1");
    if (grupo === "geral") return navigate("/notificacoes");
    // A partir da notificação mais antiga da divisão: é o período que ela cobre.
    const maisAntiga = divisoes.vendas.itens.at(-1);
    navigate(`/financeiro?aba=vendas${maisAntiga ? `&periodo=personalizado&de=${diaLocal(maisAntiga.data)}` : ""}`);
  };

  return (
    <Popover open={aberto} onOpenChange={alternar}>
      <PopoverTrigger asChild>
        <button
          title="Notificações"
          aria-label={totalNaoLidas ? `Notificações, ${totalNaoLidas} não lidas` : "Notificações"}
          className="relative flex items-center justify-center w-9 h-9 rounded-xl text-foreground hover:bg-black/[0.07] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          <Bell size={21} />
          {totalNaoLidas > 0 && (
            <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-white text-[10px] font-bold leading-4 text-center tabular-nums">
              {totalNaoLidas > 9 ? "9+" : totalNaoLidas}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent collisionPadding={12} className="w-[380px] max-w-[calc(100vw-24px)] p-0 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold">Notificações</h2>
            <span className="flex items-center gap-1 text-[10px] font-medium text-primary-soft-foreground bg-primary-soft rounded-full px-1.5 py-0.5">
              <span className="size-1.5 rounded-full bg-primary animate-pulse" />
              Ao vivo
            </span>
          </div>
          <button
            onClick={marcarTodas}
            className={cn("text-xs font-medium text-primary hover:underline cursor-pointer", !totalNaoLidas && "invisible")}
          >
            Marcar todas como lidas
          </button>
        </div>

        <div className="max-h-[460px] overflow-y-auto">
          {!algumaNotificacao && (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground border-t border-border">Nada por aqui.</p>
          )}
          {GRUPOS_NOTIFICACAO.map((grupo) => {
            const { itens, total } = divisoes[grupo];
            if (total === 0) return null;
            const d = DIVISOES[grupo];
            const fechada = fechadas.has(grupo);
            const novas = naoLidas[grupo] ?? 0;
            return (
              <section key={grupo} className="border-t border-border">
                <button
                  aria-expanded={!fechada}
                  onClick={() =>
                    setFechadas((atual) => {
                      const nova = new Set(atual);
                      if (nova.has(grupo)) nova.delete(grupo);
                      else nova.add(grupo);
                      return nova;
                    })
                  }
                  className="flex w-full items-center gap-2 px-4 py-2 bg-muted/50 hover:bg-muted text-left cursor-pointer"
                >
                  <d.icone size={14} className="text-muted-foreground" />
                  <span className="flex-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{d.rotulo}</span>
                  {novas > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold leading-5 text-center tabular-nums">
                      {novas}
                    </span>
                  )}
                  <CaretUp size={12} className={cn("text-muted-foreground transition-transform", fechada && "rotate-180")} />
                </button>
                {!fechada && (
                  <>
                    <ul className="divide-y divide-border">
                      {itens.map((n) => (
                        <li key={n.id}>
                          <button
                            onClick={() => abrir(n)}
                            className={cn(
                              "flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-muted/60 cursor-pointer",
                              !n.lida && "bg-primary-soft/30",
                            )}
                          >
                            <IconeNotificacao notificacao={n} pequeno />
                            <span className="flex-1 min-w-0">
                              <span className="flex items-center justify-between gap-2">
                                <span className={cn("text-sm truncate", !n.lida && "font-semibold")}>{n.titulo}</span>
                                <span className="text-[11px] text-muted-foreground whitespace-nowrap">{tempoRelativo(n.data)}</span>
                              </span>
                              <span className="block text-xs text-muted-foreground leading-snug truncate">{n.texto}</span>
                            </span>
                            <span className={cn("size-2 shrink-0 mt-1.5 rounded-full", !n.lida && "bg-primary")} />
                          </button>
                        </li>
                      ))}
                    </ul>
                    {(total > POR_DIVISAO || grupo === "alertas") && (
                      <button
                        onClick={() => verMais(grupo)}
                        className="flex w-full items-center justify-center gap-1 px-4 py-2 text-xs font-medium text-primary hover:bg-muted/60 cursor-pointer border-t border-border"
                      >
                        {d.mais}
                        {total > POR_DIVISAO && ` (+${total - POR_DIVISAO})`}
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-1.5 px-4 py-2.5 border-t border-border text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <LockSimple size={12} />
            Só a sua conta recebe estas notificações
          </span>
          <button onClick={() => verMais("geral")} className="font-medium text-primary hover:underline cursor-pointer">
            Histórico
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

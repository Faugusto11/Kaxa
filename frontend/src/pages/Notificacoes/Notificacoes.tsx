import { TextoNotificacao } from "@/Context/DemoModeContext";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import { CLASSE_PAGINA } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { useParametroUrl } from "@/lib/useParametroUrl";
import { useNotificacoes } from "@/Context/NotificacoesContext";
import { IconeNotificacao } from "@/components/Notificacoes/IconeNotificacao";
import type { GrupoNotificacao, NotificacaoModel } from "@/model/notificacaoModel";

const POR_PAGINA = 30;
const FILTROS: { valor: GrupoNotificacao | "todas"; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "alertas", rotulo: "Alertas" },
  { valor: "vendas", rotulo: "Vendas" },
  { valor: "geral", rotulo: "Geral" },
];

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function Notificacoes() {
  const navigate = useNavigate();
  const { marcarLida, versao } = useNotificacoes();
  const [filtroUrl, setFiltro] = useParametroUrl("grupo", "todas");
  const filtro = FILTROS.some((f) => f.valor === filtroUrl) ? (filtroUrl as GrupoNotificacao | "todas") : "todas";
  const [itens, setItens] = useState<NotificacaoModel[]>([]);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(
    async (pagina: number) => {
      setCarregando(true);
      try {
        const grupo = filtro === "todas" ? "" : `&grupo=${filtro}`;
        const res = await fetch(`/api/notificacoes?pagina=${pagina}&por_pagina=${POR_PAGINA}${grupo}`, { credentials: "include" });
        const dados = await res.json();
        setItens((atual) => (pagina === 0 ? dados.notificacoes : [...atual, ...dados.notificacoes]));
        setTotal(dados.total);
      } finally {
        setCarregando(false);
      }
    },
    [filtro],
  );

  useEffect(() => {
    carregar(0); // eslint-disable-line react-hooks/set-state-in-effect
  }, [carregar, versao]);

  const abrir = (n: NotificacaoModel) => {
    marcarLida(n);
    setItens((atual) => atual.map((x) => (x.id === n.id ? { ...x, lida: true } : x)));
    if (n.link) navigate(n.link);
  };

  return (
    <div className={CLASSE_PAGINA}>
      <div className="mb-6">
        <SeletorSegmentado tamanho="grande" valor={filtro} onChange={setFiltro} opcoes={FILTROS} />
      </div>
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {!carregando && itens.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-14 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
              <Bell size={20} />
            </div>
            <p className="text-sm font-medium">Nenhuma notificação.</p>
          </div>
        )}
        <ul className="divide-y divide-border">
          {itens.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => abrir(n)}
                className={cn("flex w-full items-start gap-3 px-4 md:px-6 py-3.5 text-left hover:bg-muted/50 cursor-pointer", !n.lida && "bg-primary-soft/30")}
              >
                <IconeNotificacao notificacao={n} />
                <span className="flex-1 min-w-0">
                  <span className={cn("block text-sm", !n.lida && "font-semibold")}>{n.titulo}</span>
                  <span className="block text-xs text-muted-foreground"><TextoNotificacao texto={n.texto} /></span>
                </span>
                <span className="text-xs text-muted-foreground whitespace-nowrap">{dataHora(n.data)}</span>
              </button>
            </li>
          ))}
        </ul>
        {itens.length < total && (
          <div className="flex justify-center px-4 py-3 border-t border-border">
            <Button variant="outline" disabled={carregando} onClick={() => carregar(Math.ceil(itens.length / POR_PAGINA))}>
              {carregando ? "Carregando..." : "Carregar mais"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

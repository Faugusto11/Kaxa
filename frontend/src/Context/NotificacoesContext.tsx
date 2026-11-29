import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import type { GrupoNotificacao, NotificacaoModel, PreferenciasNotificacaoModel } from "@/model/notificacaoModel";
import { Bell, X } from "@phosphor-icons/react";

import { GRUPOS_NOTIFICACAO, POR_DIVISAO } from "@/lib/notificacoes";

type Divisao = { itens: NotificacaoModel[]; total: number };

type ContextoNotificacoes = {
  divisoes: Record<GrupoNotificacao, Divisao>;
  naoLidas: Partial<Record<GrupoNotificacao, number>>;
  preferencias: PreferenciasNotificacaoModel;
  salvarPreferencias: (prefs: PreferenciasNotificacaoModel) => Promise<void>;
  marcarLida: (notificacao: NotificacaoModel) => void;
  marcarTodas: () => void;
  // Avisa quem está com o painel aberto, para o toast não aparecer em cima dele.
  setPainelAberto: (aberto: boolean) => void;
  // Muda a cada notificação recebida: telas que mostram números (Financeiro) recarregam por ele.
  versao: number;
  tocarSom: () => void;
};

const Contexto = createContext<ContextoNotificacoes | null>(null);

const vazio = (): Record<GrupoNotificacao, Divisao> => ({
  alertas: { itens: [], total: 0 },
  vendas: { itens: [], total: 0 },
  geral: { itens: [], total: 0 },
});

let audio: AudioContext | null = null;
// Dois tons curtos gerados na hora: sem arquivo de áudio para baixar. O navegador só toca depois da
// primeira interação com a página; antes disso falha em silêncio.
const tocarSom = () => {
  try {
    audio ??= new AudioContext();
    for (const [frequencia, atraso] of [
      [880, 0],
      [1320, 0.12],
    ]) {
      const oscilador = audio.createOscillator();
      const ganho = audio.createGain();
      oscilador.frequency.value = frequencia;
      oscilador.connect(ganho);
      ganho.connect(audio.destination);
      const t0 = audio.currentTime + atraso;
      ganho.gain.setValueAtTime(0.0001, t0);
      ganho.gain.exponentialRampToValueAtTime(0.15, t0 + 0.02);
      ganho.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      oscilador.start(t0);
      oscilador.stop(t0 + 0.26);
    }
  } catch {
    // Sem áudio disponível: a notificação continua na tela.
  }
};

export function NotificacoesProvider({ children }: { children: ReactNode }) {
  const [divisoes, setDivisoes] = useState(vazio);
  const [naoLidas, setNaoLidas] = useState<Partial<Record<GrupoNotificacao, number>>>({});
  const [preferencias, setPreferencias] = useState<PreferenciasNotificacaoModel>({ mostrar: true, som: true });
  const [versao, setVersao] = useState(0);
  const painelAberto = useRef(false);
  const navigate = useNavigate();
  // O listener do SSE é criado uma vez; lê as preferências atuais por aqui.
  const prefsRef = useRef(preferencias);
  useEffect(() => {
    prefsRef.current = preferencias;
  }, [preferencias]);

  const marcarLida = useCallback((n: NotificacaoModel) => {
    if (n.lida) return;
    const marcar = (lista: NotificacaoModel[]) => lista.map((x) => (x.id === n.id ? { ...x, lida: true } : x));
    setDivisoes((atual) => ({ ...atual, [n.grupo]: { ...atual[n.grupo], itens: marcar(atual[n.grupo].itens) } }));
    setNaoLidas((atual) => ({ ...atual, [n.grupo]: Math.max(0, (atual[n.grupo] ?? 0) - 1) }));
    fetch(`/api/notificacoes/${n.id}/lida`, { method: "PATCH", credentials: "include" }).catch(() => {});
  }, []);

  // Também lido pelo listener do SSE, que não é refeito a cada troca de página.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  const carregar = useCallback(async () => {
    try {
      const respostas = await Promise.all(
        GRUPOS_NOTIFICACAO.map((g) =>
          fetch(`/api/notificacoes?grupo=${g}&por_pagina=${POR_DIVISAO}`, { credentials: "include" }).then((r) => r.json()),
        ),
      );
      const novas = vazio();
      GRUPOS_NOTIFICACAO.forEach((g, i) => {
        novas[g] = { itens: respostas[i].notificacoes ?? [], total: respostas[i].total ?? 0 };
      });
      setDivisoes(novas);
      setNaoLidas(respostas[0]?.nao_lidas ?? {});
    } catch {
      // O sino fica vazio; a próxima notificação ao vivo ou a reconexão recarregam.
    }
  }, []);

  useEffect(() => {
    carregar(); // eslint-disable-line react-hooks/set-state-in-effect
    fetch("/api/notificacoes/preferencias", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => p && setPreferencias(p))
      .catch(() => {});

    // O EventSource reconecta sozinho quando a conexão cai; ao reconectar, recarrega o que perdeu.
    const fonte = new EventSource("/api/notificacoes/stream", { withCredentials: true });
    let conectouAntes = false;
    fonte.onopen = () => {
      if (conectouAntes) carregar();
      conectouAntes = true;
    };
    fonte.addEventListener("notificacao", (evento) => {
      const n = JSON.parse((evento as MessageEvent).data) as NotificacaoModel;
      setDivisoes((atual) => ({
        ...atual,
        [n.grupo]: { itens: [n, ...atual[n.grupo].itens].slice(0, POR_DIVISAO), total: atual[n.grupo].total + 1 },
      }));
      setNaoLidas((atual) => ({ ...atual, [n.grupo]: (atual[n.grupo] ?? 0) + 1 }));
      setVersao((v) => v + 1);

      if (!prefsRef.current.mostrar || painelAberto.current) return;
      toast.custom(
        (t) => (
          <div
            className={`flex w-[340px] max-w-[calc(100vw-32px)] rounded-xl border border-border bg-card shadow-lg overflow-hidden transition-opacity ${t.visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <button
              onClick={() => {
                toast.dismiss(t.id);
                marcarLida(n);
                if (n.link) navigateRef.current(n.link);
              }}
              className="flex flex-1 min-w-0 items-start gap-3 pl-4 pr-2 py-3 text-left cursor-pointer hover:bg-muted"
            >
              {/* Um ícone só: o mapa por tipo fica no sino, que carrega sob demanda. */}
              <span
                className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${n.grupo === "alertas" ? "bg-warning text-warning-foreground" : "bg-primary-soft text-primary-soft-foreground"}`}
              >
                <Bell size={16} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-foreground">{n.titulo}</span>
                <span className="block text-xs text-muted-foreground truncate">{n.texto}</span>
              </span>
            </button>
            <button
              onClick={() => {
                toast.dismiss(t.id);
                marcarLida(n);
              }}
              title="Dispensar"
              aria-label="Dispensar notificação"
              className="flex w-11 shrink-0 items-center justify-center text-muted-foreground cursor-pointer hover:bg-muted hover:text-foreground"
            >
              <X size={16} />
            </button>
          </div>
        ),
        { position: "top-right", duration: 5000 },
      );
      if (prefsRef.current.som) tocarSom();
    });
    return () => fonte.close();
  }, [carregar, marcarLida]);

  const marcarTodas = () => {
    setDivisoes((atual) => {
      const novas = vazio();
      GRUPOS_NOTIFICACAO.forEach((g) => {
        novas[g] = { ...atual[g], itens: atual[g].itens.map((x) => ({ ...x, lida: true })) };
      });
      return novas;
    });
    setNaoLidas({});
    fetch("/api/notificacoes/lidas", { method: "PATCH", credentials: "include" }).catch(() => {});
  };

  const salvarPreferencias = async (prefs: PreferenciasNotificacaoModel) => {
    const anteriores = preferencias;
    setPreferencias(prefs);
    const res = await fetch("/api/notificacoes/preferencias", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(prefs),
    }).catch(() => null);
    if (!res?.ok) {
      setPreferencias(anteriores);
      toast.error("Não foi possível salvar a preferência.");
    }
  };

  return (
    <Contexto.Provider
      value={{
        divisoes,
        naoLidas,
        preferencias,
        salvarPreferencias,
        marcarLida,
        marcarTodas,
        setPainelAberto: (aberto) => {
          painelAberto.current = aberto;
          if (aberto) toast.dismiss();
        },
        versao,
        tocarSom,
      }}
    >
      {children}
    </Contexto.Provider>
  );
}

export function useNotificacoes() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useNotificacoes deve ser usado dentro de NotificacoesProvider");
  return ctx;
}

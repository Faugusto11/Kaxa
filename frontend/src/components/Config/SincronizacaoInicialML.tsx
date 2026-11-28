import { useEffect, useState } from "react";

type Etapa = { feito: number; total: number; concluida: boolean; erro: boolean };
type Estado = { ativa: boolean; anuncios: Etapa; vendas: Etapa };

// Barra da importação que roda logo depois de conectar a conta do Mercado Livre.
// Consulta o backend a cada segundo enquanto ela está rodando; some ao terminar.
export default function SincronizacaoInicialML({ iniciou }: { iniciou: boolean }) {
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    let ativo = true;
    let timer: ReturnType<typeof setTimeout>;
    const consultar = async () => {
      try {
        const res = await fetch("/api/anuncios/sincronizacao-inicial", { credentials: "include" });
        if (!res.ok || !ativo) return;
        const dados: Estado = await res.json();
        setEstado(dados);
        if (dados.ativa) timer = setTimeout(consultar, 1000);
      } catch {
        // Sem resposta, a barra só não aparece; a importação continua no servidor.
      }
    };
    consultar();
    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [iniciou]);

  // Logo após conectar mostra o resultado final; fora disso, só enquanto estiver rodando.
  if (!estado || (!estado.ativa && !iniciou)) return null;

  return (
    <div className="mx-6 mb-3 space-y-3 rounded-lg border border-border px-4 py-3" aria-live="polite">
      <p className="text-sm font-semibold text-foreground">
        {estado.ativa ? "Importando dados do Mercado Livre…" : "Importação concluída"}
      </p>
      <Linha rotulo="Anúncios" etapa={estado.anuncios} />
      <Linha rotulo="Vendas" etapa={estado.vendas} />
    </div>
  );
}

function Linha({ rotulo, etapa }: { rotulo: string; etapa: Etapa }) {
  const percent = etapa.concluida ? 100 : etapa.total > 0 ? Math.round((etapa.feito / etapa.total) * 100) : 0;
  const texto = etapa.erro
    ? "falhou"
    : etapa.concluida
      ? `${etapa.total} no total`
      : etapa.total > 0
        ? `${etapa.feito} de ${etapa.total}`
        : "buscando…";
  return (
    <div>
      <div className="flex justify-between text-xs text-muted-foreground mb-1">
        <span>{rotulo}</span>
        <span className={`tabular-nums ${etapa.erro ? "text-destructive" : ""}`}>{texto}</span>
      </div>
      <div
        className="h-1.5 rounded-full bg-muted overflow-hidden"
        role="progressbar"
        aria-label={rotulo}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${etapa.erro ? "bg-destructive" : "bg-primary"} ${!etapa.concluida && etapa.total === 0 ? "w-1/3 animate-pulse" : ""}`}
          style={etapa.concluida || etapa.total > 0 ? { width: `${percent}%` } : undefined}
        />
      </div>
    </div>
  );
}

import { Bell, SpeakerHigh } from "@phosphor-icons/react";
import { useNotificacoes } from "@/Context/NotificacoesContext";

const Interruptor = ({ ligado, desabilitado, onClick, rotulo }: { ligado: boolean; desabilitado?: boolean; onClick: () => void; rotulo: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={ligado}
    aria-label={rotulo}
    disabled={desabilitado}
    onClick={onClick}
    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${ligado ? "bg-modamym-green" : "bg-borda-campo"}`}
  >
    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${ligado ? "translate-x-6" : "translate-x-1"}`} />
  </button>
);

// O som depende do aviso na tela: com o aviso desligado ele fica bloqueado, mas o valor salvo
// continua e volta quando o aviso é religado.
export default function PreferenciasNotificacoes() {
  const { preferencias: p, salvarPreferencias, tocarSom } = useNotificacoes();
  const somAtivo = p.mostrar && p.som;

  return (
    <section className="bg-card rounded-xl shadow-sm border border-border p-6">
      <h2 className="text-base font-bold text-foreground flex items-center gap-2">
        <Bell size={18} className="text-modamym-green" />
        Notificações
      </h2>
      <p className="text-sm text-muted-foreground mt-0.5 mb-5">O sino do cabeçalho guarda tudo. Aqui você escolhe se elas também aparecem na tela.</p>
      <div className="divide-y divide-border">
        <div className="flex items-start justify-between gap-4 pb-4">
          <div>
            <p className="text-sm font-medium text-foreground">Mostrar notificações na tela</p>
            <p className="text-xs text-muted-foreground mt-0.5">Um aviso aparece no canto quando chega algo novo.</p>
          </div>
          <Interruptor rotulo="Mostrar notificações na tela" ligado={p.mostrar} onClick={() => salvarPreferencias({ ...p, mostrar: !p.mostrar })} />
        </div>
        <div className="flex items-start justify-between gap-4 pt-4">
          <div>
            <p className={`text-sm font-medium ${p.mostrar ? "text-foreground" : "text-muted-foreground"}`}>Tocar som</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {p.mostrar ? "Toca um aviso curto junto com a notificação." : "Ligue a opção acima para usar o som."}
            </p>
            <button
              type="button"
              onClick={tocarSom}
              disabled={!somAtivo}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
            >
              <SpeakerHigh size={14} />
              Testar som
            </button>
          </div>
          <Interruptor
            rotulo="Tocar som"
            ligado={somAtivo}
            desabilitado={!p.mostrar}
            onClick={() => {
              salvarPreferencias({ ...p, som: !p.som });
              if (!p.som) tocarSom();
            }}
          />
        </div>
      </div>
    </section>
  );
}

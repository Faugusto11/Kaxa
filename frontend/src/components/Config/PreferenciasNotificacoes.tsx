import { Bell, SpeakerHigh } from "@phosphor-icons/react";
import { useNotificacoes } from "@/Context/NotificacoesContext";
import { SONS, tocarSom } from "@/lib/sons";

const Interruptor = ({ ligado, desabilitado, onClick, rotulo }: { ligado: boolean; desabilitado?: boolean; onClick: () => void; rotulo: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={ligado}
    aria-label={rotulo}
    disabled={desabilitado}
    onClick={onClick}
    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${ligado ? "bg-kaxa-green" : "bg-borda-campo"}`}
  >
    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${ligado ? "translate-x-6" : "translate-x-1"}`} />
  </button>
);

// O som depende do aviso na tela: com o aviso desligado ele fica bloqueado, mas o valor salvo
// continua e volta quando o aviso é religado.
export default function PreferenciasNotificacoes() {
  const { preferencias: p, salvarPreferencias } = useNotificacoes();
  const somAtivo = p.mostrar && p.som;

  return (
    <section className="bg-card rounded-xl shadow-sm border border-border p-6">
      <h2 className="text-base font-bold text-foreground flex items-center gap-2">
        <Bell size={18} className="text-kaxa-green" />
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
              {p.mostrar ? "Cada tipo de notificação tem o seu som. Toque para ouvir." : "Ligue a opção acima para usar o som."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(SONS).map(([tipo, { rotulo }]) => (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => tocarSom(tipo)}
                  disabled={!somAtivo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <SpeakerHigh size={14} className="text-primary" />
                  {rotulo}
                </button>
              ))}
            </div>
          </div>
          <Interruptor
            rotulo="Tocar som"
            ligado={somAtivo}
            desabilitado={!p.mostrar}
            onClick={() => {
              salvarPreferencias({ ...p, som: !p.som });
              if (!p.som) tocarSom("nova_venda");
            }}
          />
        </div>
      </div>
    </section>
  );
}

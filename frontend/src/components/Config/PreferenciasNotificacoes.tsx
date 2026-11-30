import { useState } from "react";
import { Bell, SpeakerHigh } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { useNotificacoes } from "@/Context/NotificacoesContext";
import {
  ligarNotificacaoSistema,
  mostrarNotificacaoSistema,
  notificacaoSistemaBloqueada,
  notificacaoSistemaLigada,
  suportaNotificacaoSistema,
} from "@/lib/notificacaoSistema";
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
  const [sistema, setSistema] = useState(notificacaoSistemaLigada);
  const sistemaAtivo = p.mostrar && sistema;

  const alternarSistema = async () => {
    const ligou = await ligarNotificacaoSistema(!sistema);
    setSistema(ligou);
    if (!sistema && !ligou) toast.error("O navegador bloqueou as notificações deste site.");
  };

  const testar = () => {
    const tipos = Object.keys(SONS);
    const tipo = tipos[Math.floor(Math.random() * tipos.length)];
    if (somAtivo) tocarSom(tipo);
    if (sistemaAtivo) mostrarNotificacaoSistema({ id: "teste", titulo: SONS[tipo].rotulo, texto: "Teste de notificação do Kaxa." });
    else toast(SONS[tipo].rotulo);
  };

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
        {suportaNotificacaoSistema() && (
          <div className="flex items-start justify-between gap-4 py-4">
            <div>
              <p className={`text-sm font-medium ${p.mostrar ? "text-foreground" : "text-muted-foreground"}`}>Notificações do sistema</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {notificacaoSistemaBloqueada()
                  ? "Bloqueadas: libere nas permissões do site, no navegador."
                  : "Avisa neste aparelho quando o Kaxa está em segundo plano."}
              </p>
            </div>
            <Interruptor rotulo="Notificações do sistema" ligado={sistemaAtivo} desabilitado={!p.mostrar} onClick={alternarSistema} />
          </div>
        )}
        <div className="flex items-start justify-between gap-4 pt-4">
          <div>
            <p className={`text-sm font-medium ${p.mostrar ? "text-foreground" : "text-muted-foreground"}`}>Tocar som</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {p.mostrar ? "Cada tipo de notificação tem o seu som." : "Ligue a opção acima para usar o som."}
            </p>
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
      <button
        type="button"
        onClick={testar}
        disabled={!p.mostrar}
        className="mt-5 inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <SpeakerHigh size={16} className="text-primary" />
        Testar notificação
      </button>
    </section>
  );
}

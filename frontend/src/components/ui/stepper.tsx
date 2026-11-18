import { Check } from "@phosphor-icons/react";

type StepState = "done" | "active" | "pending";

const StepBubble = ({ n, state }: { n: number; state: StepState }) => {
  const base = "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0";

  if (state === "done") {
    return (
      <div className={`${base} bg-primary text-white`}>
        <Check />
      </div>
    );
  }

  if (state === "active") {
    return (
      <div className={`${base} bg-primary text-white shadow-[0_0_0_4px_rgba(0,166,62,0.15)]`}>
        {n}
      </div>
    );
  }

  return (
    <div className={`${base} bg-muted text-muted-foreground border-2 border-border`}>{n}</div>
  );
};

/**
 * Indicador de progresso dos fluxos de várias etapas (criação de anúncio, cadastro manual de
 * produto e entrada por NF-e). `step` é 1-based, alinhado com o currentStep dos contextos.
 */
export const Stepper = ({ steps, step, subetapas }: {
  steps: string[];
  step: number;
  // Sub-etapas da etapa atual (as variações em "Dados do Produto"), numa segunda linha do mesmo quadro.
  subetapas?: { rotulos: string[]; atual: number };
}) => {
  const getState = (n: number): StepState => (n < step ? "done" : n === step ? "active" : "pending");

  return (
    <div className="bg-card border-[1.5px] border-border rounded-2xl mb-6">
    <div className="flex items-center px-4 sm:px-6 py-[18px] gap-2 overflow-x-auto">
      {steps.map((label, i) => {
        const n = i + 1;
        const isLast = i === steps.length - 1;
        const labelColor = getState(n) === "pending" ? "text-muted-foreground" : "text-foreground";

        return (
          <div key={label} className="flex items-center shrink-0" style={isLast ? {} : { flex: 1 }}>
            <div className="flex items-center gap-2.5" style={isLast ? {} : { flex: 1 }}>
              <StepBubble n={n} state={getState(n)} />
              {/* No celular só a etapa atual mostra o nome; as outras ficam no número. */}
              <div className={`text-[13px] whitespace-nowrap font-bold ${labelColor} ${getState(n) === "active" ? "" : "hidden lg:block"}`}>{label}</div>
            </div>
          </div>
        );
      })}
    </div>
    {subetapas && (
      <div className="flex items-center gap-2 border-t border-border px-4 sm:px-6 py-3 overflow-x-auto">
        <span className="text-xs font-semibold text-muted-foreground shrink-0">Variações</span>
        {subetapas.rotulos.map((rotulo, i) => {
          const estado = i < subetapas.atual ? "done" : i === subetapas.atual ? "active" : "pending";
          return (
            <div key={`${i}-${rotulo}`} className="flex items-center gap-2 shrink-0">
              {i > 0 && <div className={`h-px w-4 sm:w-8 ${estado === "pending" ? "bg-border" : "bg-primary"}`} />}
              <div
                aria-current={estado === "active" ? "step" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  estado === "active" ? "bg-primary text-primary-foreground" : estado === "done" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                }`}
              >
                {estado === "done" ? <Check size={12} weight="bold" /> : <span className="tabular-nums">{i + 1}</span>}
                <span className={estado === "active" ? "" : "hidden sm:inline"}>{rotulo}</span>
              </div>
            </div>
          );
        })}
      </div>
    )}
    </div>
  );
};

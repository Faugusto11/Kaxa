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
export const Stepper = ({ steps, step }: { steps: string[]; step: number }) => {
  const getState = (n: number): StepState => (n < step ? "done" : n === step ? "active" : "pending");

  return (
    <div className="flex items-center bg-card border-[1.5px] border-border rounded-2xl px-4 sm:px-6 py-[18px] mb-6 gap-2 overflow-x-auto">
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
  );
};

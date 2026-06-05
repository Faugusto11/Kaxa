import { Check } from "@phosphor-icons/react";
import Step3 from "../../components/AdsCreate/Step3";
import Step4 from "../../components/AdsCreate/Step4";
import { useAnuncioContext } from "@/Context/AdsContext";
import Selecionar from "../../components/AdsCreate/Selecionar";
import Configurar from "../../components/AdsCreate/Configurar";

/* ── TYPES ── */
type StepState = "done" | "active" | "pending";
type ToastType = "success" | "error" | "loading";

export interface Toast {
  id: number;
  msg: string;
  type: ToastType;
}

export const MOCK_TOASTS: Toast[] = [
  { id: 1, msg: "Anúncio publicado com sucesso!", type: "success" },
];

/* ── STEPPER ── */
function StepBubble({ n, state }: { n: number; state: StepState }) {
  const base =
    "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0";
  if (state === "done")
    return (
      <div className={`${base} bg-primary text-white`}>
        <Check />
      </div>
    );
  if (state === "active")
    return (
      <div
        className={`${base} bg-primary text-white shadow-[0_0_0_4px_rgba(0,166,62,0.15)]`}
      >
        {n}
      </div>
    );
  return (
    <div
      className={`${base} bg-muted text-muted-foreground border-2 border-border`}
    >
      {n}
    </div>
  );
}

function Connector({ active }: { active: boolean }) {
  return (
    <div
      className="h-0.5 mx-3 transition-all duration-300 flex-shrink-0"
      style={{
        width: 48,
        minWidth: 48,
        background: active ? "#00A63E" : "#E5E7EB",
      }}
    />
  );
}

const STEPS = ["Selecionar", "Configurar", "Publicar"];

function Stepper({ step }: { step: number }) {
  function getState(n: number): StepState {
    if (n < step) return "done";
    if (n === step) return "active";
    return "pending";
  }
  return (
    <div className="flex items-center bg-card border-[1.5px] border-border rounded-2xl px-6 py-[18px] mb-6 overflow-x-auto">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = getState(n);
        const isLast = i === STEPS.length - 1;
        const labelColor =
          state === "pending" ? "text-muted-foreground" : "text-foreground";
        return (
          <div key={n} className="flex items-center shrink-0" style={isLast ? {} : { flex: 1 }}>
            <div className="flex items-center gap-2.5" style={isLast ? {} : { flex: 1 }}>
              <StepBubble n={n} state={state} />
              <div>
                <div className={`text-[13px] whitespace-nowrap font-bold ${labelColor}`}>
                  {label}
                </div>
              </div>
            </div>
            {!isLast && <Connector active={step > n} />}
          </div>
        );
      })}
    </div>
  );
}

const AdsCreate = () => {

  const { currentStep } = useAnuncioContext()

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <Stepper step={currentStep} />

      {currentStep === 1 && <Selecionar />}
      {/* {currentStep === 2 && <Configurar />} */}
      {/* {currentStep === 3 && <Step3 />}
      {currentStep === 4 && <Step4 />} */}
    </div>
  );
};

export default AdsCreate;

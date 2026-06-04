import { useState } from "react";
import { Check } from "@phosphor-icons/react";
import { useProductContext } from "@/Context/ProductContext";
import CadastroManual from "@/components/Products/ProducsCreate/CreateProductsManual/Cadastro/CadastroManual";
import Confirmacao from "@/components/Products/ProducsCreate/CreateProductsManual/Confirmacao";
import Conclusao from "@/components/Products/ProducsCreate/CreateProductsManual/Conclusao";

/* ── STEPPER ── */
type StepState = "done" | "active" | "pending";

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

const STEPS = ["Cadastro / Editar", "Confirmação"];

function Stepper({ step }: { step: number }) {
  function getState(n: number): StepState {
    if (n < step) return "done";
    if (n === step) return "active";
    return "pending";
  }

  return (
    <div className="flex items-center bg-card border-[1.5px] border-border rounded-2xl px-6 py-[18px] mb-7">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = getState(n);
        const labelColor =
          state === "pending" ? "text-muted-foreground" : "text-foreground";
        return (
          <div key={n} className="flex items-center" style={{ flex: 1 }}>
            <div className="flex items-center gap-2.5 flex-1">
              <StepBubble n={n} state={state} />
              <div>
                <div className={`text-[13px] font-bold ${labelColor}`}>
                  {label}
                </div>
              </div>
            </div>
            {i < STEPS.length - 1 && <Connector active={step > n} />}
          </div>
        );
      })}
    </div>
  );
}

const CreateProductsManual = () => {

  const {currentStep} = useProductContext()

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <Stepper step={currentStep} />

      {currentStep === 1 && <CadastroManual />}
      {currentStep === 2 && <Confirmacao />}
      {currentStep === 3 && <Conclusao />}
    </div>
  );
};

export default CreateProductsManual;

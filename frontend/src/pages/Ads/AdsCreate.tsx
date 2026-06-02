import { Check } from "lucide-react";
import Step1 from "../../components/AdsCreate/Step1";
import Step2 from "../../components/AdsCreate/Step2";
import Step3 from "../../components/AdsCreate/Step3";
import Step4 from "../../components/AdsCreate/Step4";
import { useState } from "react";

/* ── TYPES ── */
type StepState = "done" | "active" | "pending";
type ToastType = "success" | "error" | "loading";

export interface Product {
  id: number;
  type: "individual" | "family";
  name: string;
  ean: string;
  sku: string;
  cat: string;
  stock: number;
  cost: number;
  img: string;
  famId: string | null;
  mlId: string | null;
  vars?: string[];
}

export interface Toast {
  id: number;
  msg: string;
  type: ToastType;
}

/* ── MOCK DATA ── */
export const MOCK_PRODUCTS: Product[] = [
  {
    id: 1,
    type: "individual",
    name: "Sapato Beira Rio Salto Baixo Feminino",
    ean: "7891234560001",
    sku: "SAP-BR-01",
    cat: "Calçados",
    stock: 124,
    cost: 89.9,
    img: "",
    famId: null,
    mlId: null,
  },
  {
    id: 2,
    type: "individual",
    name: "Parka Feminina Consciência Premium",
    ean: "7891234560002",
    sku: "PK-FEM-L",
    cat: "Jaquetas",
    stock: 38,
    cost: 115.0,
    img: "",
    famId: "FAM-001",
    mlId: null,
  },
  {
    id: 3,
    type: "individual",
    name: "Bota Beira Rio Luxo Napa Elegante",
    ean: "7891234560003",
    sku: "BOT-BR-NP",
    cat: "Calçados",
    stock: 0,
    cost: 120.4,
    img: "",
    famId: null,
    mlId: "MLB429713695",
  },
  {
    id: 4,
    type: "individual",
    name: "Sapato Feminino Ultraconforto Napa Suprema",
    ean: "7891234560004",
    sku: "SAP-UC-NS",
    cat: "Calçados",
    stock: 67,
    cost: 92.15,
    img: "",
    famId: null,
    mlId: null,
  },
  {
    id: 5,
    type: "family",
    name: "Família Parka Consciência (P, M, G, GG)",
    ean: "—",
    sku: "FAM-001",
    cat: "Jaquetas",
    stock: 85,
    cost: 115.0,
    img: "",
    famId: "FAM-001",
    mlId: "MLB112233445",
    vars: ["P (18 un.)", "M (25 un.)", "G (27 un.)", "GG (15 un.)"],
  },
  {
    id: 6,
    type: "family",
    name: "Família Sapato Beira Rio (35-40)",
    ean: "—",
    sku: "FAM-002",
    cat: "Calçados",
    stock: 312,
    cost: 89.9,
    img: "",
    famId: "FAM-002",
    mlId: null,
    vars: [
      "Nº35 (52)",
      "Nº36 (67)",
      "Nº37 (71)",
      "Nº38 (55)",
      "Nº39 (42)",
      "Nº40 (25)",
    ],
  },
];

export const MOCK_SELECTED: Product = MOCK_PRODUCTS[0];

export const MOCK_AD = {
  title: "Sapato Beira Rio Salto Baixo Feminino Bico Fino",
  desc: "Sapato feminino em couro legítimo com salto de 3 cm, bico fino e palmilha anatômica. Disponível nos tamanhos 35 ao 40. Ideal para uso casual e executivo.",
  price: "189,90",
  qty: "50",
  adType: "premium" as const,
  mlId: "MLB512847392",
};

export const MOCK_TOASTS: Toast[] = [
  { id: 1, msg: "Anúncio publicado com sucesso!", type: "success" },
];

/* ── STEPPER ── */
function StepBubble({ n, state }: { n: number; state: StepState }) {
  const base =
    "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0";
  if (state === "done")
    return (
      <div className={`${base} bg-[#00A63E] text-white`}>
        <Check />
      </div>
    );
  if (state === "active")
    return (
      <div
        className={`${base} bg-[#00A63E] text-white shadow-[0_0_0_4px_rgba(0,166,62,0.15)]`}
      >
        {n}
      </div>
    );
  return (
    <div
      className={`${base} bg-[#F4F6F8] text-[#99A1AF] border-2 border-[#E5E7EB]`}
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
    <div className="flex items-center bg-white border-[1.5px] border-[#E5E7EB] rounded-2xl px-6 py-[18px] mb-6 overflow-x-auto">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = getState(n);
        const isLast = i === STEPS.length - 1;
        const labelColor =
          state === "pending" ? "text-[#99A1AF]" : "text-[#101828]";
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
  const [currentStep, setCurrentStep] = useState(1);

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen">
      <main className="flex-1 flex flex-col min-h-screen w-full overflow-hidden">
        <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
          <header className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900">
              Cadastro de Produtos por NF
            </h1>
          </header>

          <Stepper step={currentStep} />

          {currentStep === 1 && (
            <Step1 products={MOCK_PRODUCTS} selected={MOCK_SELECTED} />
          )}
          {currentStep === 2 && <Step2 selected={MOCK_SELECTED} ad={MOCK_AD} />}
          {currentStep === 3 && <Step3 selected={MOCK_SELECTED} ad={MOCK_AD} />}
          {currentStep === 4 && (
            <Step4 title={MOCK_AD.title} mlId={MOCK_AD.mlId} />
          )}
        </div>
      </main>
    </div>
  );
};

export default AdsCreate;

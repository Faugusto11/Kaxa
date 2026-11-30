import { createContext, useContext, useEffect, useState } from "react";
import { definirOcultarAvisosML } from "@/lib/avisosML";
import { PEDIDO_NO_TEXTO } from "@/lib/notificacoes";

type DemoModeContextType = {
  demoMode: boolean;
  toggleDemoMode: () => void;
};

const DemoModeContext = createContext<DemoModeContextType>({
  demoMode: false,
  toggleDemoMode: () => {},
});

export const DemoModeProvider = ({ children }: { children: React.ReactNode }) => {
  const [demoMode, setDemoMode] = useState(false);
  const toggleDemoMode = () => setDemoMode((v) => !v);
  // Avisos do Mercado Livre somem no modo apresentação (ver lib/avisosML).
  useEffect(() => definirOcultarAvisosML(demoMode), [demoMode]);
  return (
    <DemoModeContext.Provider value={{ demoMode, toggleDemoMode }}>
      {children}
    </DemoModeContext.Provider>
  );
};

export const useDemoMode = () => useContext(DemoModeContext);

export const TextoNotificacao = ({ texto }: { texto: string }) => (
  <>{texto.split(PEDIDO_NO_TEXTO).map((parte, i) => (i % 2 ? <Redacted key={i}>{parte}</Redacted> : parte))}</>
);

export const Redacted = ({ children }: { children: React.ReactNode }) => {
  const { demoMode } = useDemoMode();
  if (!demoMode) return <>{children}</>;
  return (
    <span className="blur-sm select-none pointer-events-none">
      {children}
    </span>
  );
};

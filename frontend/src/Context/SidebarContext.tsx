import { createContext, useContext, useState, type ReactNode } from "react";

interface SidebarContextModel {
  isExpanded: boolean;
  isPinned: boolean;
  handleToggle: () => void;
  expand: () => void;
  collapse: () => void;
}

const SidebarContext = createContext<SidebarContextModel | null>(null);

export const useSidebar = () => {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar deve ser usado dentro de SidebarProvider");
  return ctx;
};

// Menu fixado sobrevive ao recarregar a página (CT-73.3/83.3), como o tema. Storage bloqueado
// (aba anônima) cai no padrão: menu solto.
const CHAVE_MENU_FIXADO = "menu_fixado";
const lerMenuFixado = () => {
  try {
    return localStorage.getItem(CHAVE_MENU_FIXADO) === "1";
  } catch {
    return false;
  }
};
const salvarMenuFixado = (fixado: boolean) => {
  try {
    localStorage.setItem(CHAVE_MENU_FIXADO, fixado ? "1" : "0");
  } catch {
    // sem storage, vale só nesta sessão
  }
};

export const SidebarProvider = ({ children }: { children: ReactNode }) => {
  const [isExpanded, setIsExpanded] = useState(lerMenuFixado);
  const [isPinned, setIsPinned] = useState(lerMenuFixado);

  const expand = () => setIsExpanded(true);
  const collapse = () => setIsExpanded(false);

  const handleToggle = () => {
    const fixar = !isPinned;
    setIsPinned(fixar);
    setIsExpanded(fixar);
    salvarMenuFixado(fixar);
  };

  return (
    <SidebarContext.Provider value={{ isExpanded, isPinned, handleToggle, expand, collapse }}>
      {children}
    </SidebarContext.Provider>
  );
};

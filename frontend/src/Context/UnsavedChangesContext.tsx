import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Warning } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

// Destino pendente de confirmação: um caminho (link clicado) ou um passo no histórico (-1, do
// botão Voltar). O voltar não é um <a>, então não passa pelo listener de clique e precisa pedir
// a navegação por aqui para cair no mesmo diálogo.
type DestinoPendente = { para: string } | { delta: number };

interface UnsavedChangesContextValue {
  isDirty: boolean;
  setDirty: (dirty: boolean) => void;
  // Navega, mas antes pergunta se há alterações não salvas.
  navegarProtegido: (destino: string | number, opcoes?: { replace?: boolean }) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | undefined>(undefined);

export function useUnsavedChanges() {
  const ctx = useContext(UnsavedChangesContext);
  if (!ctx) throw new Error("useUnsavedChanges deve ser usado dentro de UnsavedChangesProvider");
  return ctx;
}

function encontrarLinkInterno(alvo: EventTarget | null): HTMLAnchorElement | null {
  if (!(alvo instanceof Element)) return null;
  const link = alvo.closest("a");
  if (!link || !link.href) return null;
  if (link.target && link.target !== "_self") return null;
  if (link.hasAttribute("download")) return null;
  if (link.origin !== window.location.origin) return null;
  return link;
}

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(isDirty);
  useLayoutEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  const [pendente, setPendente] = useState<(DestinoPendente & { replace?: boolean }) | null>(null);
  const navigate = useNavigate();

  const setDirty = useCallback((dirty: boolean) => setIsDirty(dirty), []);

  const irPara = useCallback(
    (destino: DestinoPendente & { replace?: boolean }) => {
      if ("delta" in destino) navigate(destino.delta);
      else navigate(destino.para, { replace: destino.replace });
    },
    [navigate],
  );

  const navegarProtegido = useCallback(
    (destino: string | number, opcoes?: { replace?: boolean }) => {
      const alvo = typeof destino === "number" ? { delta: destino } : { para: destino, replace: opcoes?.replace };
      if (isDirtyRef.current) setPendente(alvo);
      else irPara(alvo);
    },
    [irPara],
  );

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!isDirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!isDirtyRef.current) return;
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const link = encontrarLinkInterno(e.target);
      if (!link) return;

      const destino = link.pathname + link.search + link.hash;
      if (destino === window.location.pathname + window.location.search + window.location.hash) return;

      e.preventDefault();
      setPendente({ para: destino });
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  function confirmarSaida() {
    const destino = pendente;
    setPendente(null);
    setIsDirty(false);
    // O ref só acompanha o estado no próximo render; a tela de destino não pode herdar o "sujo".
    isDirtyRef.current = false;
    if (destino) irPara(destino);
  }

  return (
    <UnsavedChangesContext.Provider value={{ isDirty, setDirty, navegarProtegido }}>
      {children}

      <Dialog open={!!pendente} onOpenChange={(v) => { if (!v) setPendente(null); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Warning size={16} className="text-warning-foreground" />
              Sair sem salvar?
            </DialogTitle>
          </DialogHeader>

          <div className="px-6 py-5 text-sm text-muted-foreground">
            Há alterações que ainda não foram salvas. Se você sair agora, essas alterações serão perdidas.
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" onClick={confirmarSaida}>
              Sair sem salvar
            </Button>
            <Button variant="outline" onClick={() => setPendente(null)}>
              Continuar editando
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </UnsavedChangesContext.Provider>
  );
}

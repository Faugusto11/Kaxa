import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Warning } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Confirmação no modal do sistema, no lugar do window.confirm (#63): o diálogo do navegador não
// segue o tema nem o padrão dos outros modais. Uso: `if (!(await confirmar({ ... }))) return;`.
export type PedidoConfirmacao = {
  titulo: string;
  mensagem: string;
  rotuloConfirmar?: string;
  // Ação que apaga ou desfaz algo: botão vermelho.
  destrutivo?: boolean;
};

type Confirmar = (pedido: PedidoConfirmacao) => Promise<boolean>;

const ConfirmacaoContext = createContext<Confirmar | undefined>(undefined);

export function useConfirmar() {
  const ctx = useContext(ConfirmacaoContext);
  if (!ctx) throw new Error("useConfirmar deve ser usado dentro de ConfirmacaoProvider");
  return ctx;
}

export function ConfirmacaoProvider({ children }: { children: ReactNode }) {
  const [pedido, setPedido] = useState<PedidoConfirmacao | null>(null);
  const resolver = useRef<((resposta: boolean) => void) | null>(null);

  const confirmar = useCallback<Confirmar>((novo) => {
    // Um pedido novo antes de responder o anterior conta como "não" para o anterior.
    resolver.current?.(false);
    setPedido(novo);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const responder = (resposta: boolean) => {
    resolver.current?.(resposta);
    resolver.current = null;
    setPedido(null);
  };

  return (
    <ConfirmacaoContext.Provider value={confirmar}>
      {children}

      <Dialog open={!!pedido} onOpenChange={(aberto) => !aberto && responder(false)}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Warning size={16} className={pedido?.destrutivo ? "text-destructive" : "text-warning-foreground"} />
              {pedido?.titulo}
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 text-sm text-muted-foreground">{pedido?.mensagem}</div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant={pedido?.destrutivo ? "destructive" : "default"} onClick={() => responder(true)}>
              {pedido?.rotuloConfirmar ?? "Confirmar"}
            </Button>
            <Button variant="outline" onClick={() => responder(false)}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmacaoContext.Provider>
  );
}

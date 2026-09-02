import { useState } from "react";
import { Warning, Package, PlusCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ConflitoDuplicidadeModel } from "@/model/productModel";
import { cn } from "@/lib/utils";

type Resolucoes = Record<number, { acao: "somar" | "novo" }>;

type ConflitoDuplicidadeDialogProps = {
  conflitos: ConflitoDuplicidadeModel[] | null;
  onCancelar: () => void;
  onConfirmar: (resolucoes: Resolucoes) => void;
};

// Diálogo compartilhado entre o cadastro manual e a importação de NF-e: sempre que o backend
// encontra um produto já cadastrado com o mesmo SKU ou GTIN de um item que está sendo enviado, ele
// devolve 409 com esses conflitos em vez de escrever qualquer coisa. Aqui o usuário decide, item a
// item, se quer somar a quantidade ao produto já existente ou cadastrar mesmo assim um novo produto
// — esta segunda opção só é oferecida para conflito de GTIN: SKU é a identidade única do produto no
// banco (uk_produto_sku), então repetir o cadastro com o mesmo SKU sempre falharia.
function ConflitoDuplicidadeDialog({ conflitos, onCancelar, onConfirmar }: ConflitoDuplicidadeDialogProps) {
  if (!conflitos || conflitos.length === 0) return null;

  // Remonta o diálogo (e zera as escolhas) sempre que chega um conjunto novo de conflitos, em vez
  // de sincronizar isso via useEffect: cada rodada de conflitos é, por natureza, um formulário novo.
  return (
    <ConflitoDuplicidadeDialogInner
      key={conflitos.map((c) => c.index).join("-")}
      conflitos={conflitos}
      onCancelar={onCancelar}
      onConfirmar={onConfirmar}
    />
  );
}

function ConflitoDuplicidadeDialogInner({ conflitos, onCancelar, onConfirmar }: {
  conflitos: ConflitoDuplicidadeModel[];
  onCancelar: () => void;
  onConfirmar: (resolucoes: Resolucoes) => void;
}) {
  const [resolucoes, setResolucoes] = useState<Resolucoes>({});

  const todosResolvidos = conflitos.every((c) => resolucoes[c.index]);

  function escolher(index: number, acao: "somar" | "novo") {
    setResolucoes((atual) => ({ ...atual, [index]: { acao } }));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancelar(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Warning size={18} className="text-warning-foreground" />
            SKU ou EAN já cadastrado
          </DialogTitle>
          <DialogDescription>
            {conflitos.length === 1
              ? "Um dos itens tem o mesmo SKU ou código de barras (EAN/GTIN) de um produto que já existe no sistema. Escolha o que fazer:"
              : `${conflitos.length} itens têm o mesmo SKU ou código de barras (EAN/GTIN) de produtos que já existem no sistema. Escolha o que fazer em cada um:`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 max-h-[50vh] overflow-y-auto pr-1">
          {conflitos.map((c) => {
            const escolha = resolucoes[c.index]?.acao;
            return (
              <div key={c.index} className="rounded-2xl border border-border p-3.5">
                <p className="text-xs text-muted-foreground mb-2">
                  {c.tipo === "sku" ? "SKU" : "EAN"}{" "}
                  <span className="font-mono">{c.valor}</span> já pertence a:
                </p>
                <div className="rounded-xl bg-muted/50 px-3 py-2 mb-3">
                  <p className="text-sm font-medium text-foreground">{c.produto_existente.nome_produto}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    SKU {c.produto_existente.sku_produto} · {c.produto_existente.quantidade_produto} un. em estoque
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => escolher(c.index, "somar")}
                    className={cn(
                      "flex-1 flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                      escolha === "somar"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-foreground hover:bg-muted/50",
                    )}
                  >
                    <Package size={15} className="shrink-0" />
                    Somar ao estoque existente
                  </button>
                  {c.tipo === "gtin" && (
                    <button
                      type="button"
                      onClick={() => escolher(c.index, "novo")}
                      className={cn(
                        "flex-1 flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                        escolha === "novo"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-foreground hover:bg-muted/50",
                      )}
                    >
                      <PlusCircle size={15} className="shrink-0" />
                      Cadastrar como produto novo
                    </button>
                  )}
                </div>
                {c.tipo === "sku" && (
                  <p className="text-xs text-muted-foreground mt-2">
                    O SKU precisa ser único no sistema. Se não for o mesmo produto, volte e digite outro SKU.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancelar}>Voltar</Button>
          <Button disabled={!todosResolvidos} onClick={() => onConfirmar(resolucoes)}>
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ConflitoDuplicidadeDialog;

import { useEffect } from "react";
import { ArrowRight, Plus, CheckCircle } from "@phosphor-icons/react";
import { Redacted } from "@/Context/DemoModeContext";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";
import { Link } from "react-router-dom";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";

function ConclusaoNF() {
  const { notaNFe, produtosEmCadastro, resetFluxoNFe, resultadoNFe } =
    useProductContext();
  const { setDirty } = useUnsavedChanges();

  useEffect(() => {
    setDirty(false);
  }, [setDirty]);

  const totalQtd = produtosEmCadastro.reduce(
    (s, i) => s + i.quantidade_produto,
    0,
  );
  const totalValor = produtosEmCadastro.reduce(
    (s, i) => s + i.quantidade_produto * i.custo_produto,
    0,
  );

  return (
    <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
      <div className="text-center px-10 py-[60px]">
        <CheckCircle size={56} className="text-primary mx-auto mb-4" weight="duotone" />
        <div className="text-2xl font-bold text-foreground mb-2">
          NF-e registrada com sucesso!
        </div>
        <div className="text-sm text-muted-foreground max-w-[420px] mx-auto mb-5 leading-relaxed">
          <strong>{produtosEmCadastro.length} produtos</strong> e{" "}
          <strong>{totalQtd} unidades</strong> foram adicionados ao estoque.
          {notaNFe && (
            <>
              <br />
              NF-e nº <strong><Redacted>{notaNFe.numero_nota}</Redacted></strong> do fornecedor{" "}
              <strong><Redacted>{notaNFe.fornecedor}</Redacted></strong> registrada com valor total de{" "}
              <strong>
                {totalValor.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </strong>
              .
            </>
          )}
        </div>

        {resultadoNFe && (
          <div className="inline-flex gap-4 mb-7 bg-muted rounded-xl px-5 py-3 border border-border">
            {resultadoNFe.novos > 0 && (
              <div className="text-center">
                <div className="text-lg font-bold text-primary">{resultadoNFe.novos}</div>
                <div className="text-xs text-muted-foreground font-medium">novo{resultadoNFe.novos !== 1 ? "s" : ""}</div>
              </div>
            )}
            {resultadoNFe.novos > 0 && resultadoNFe.atualizados > 0 && (
              <div className="w-px bg-border" />
            )}
            {resultadoNFe.atualizados > 0 && (
              <div className="text-center">
                <div className="text-lg font-bold text-foreground">{resultadoNFe.atualizados}</div>
                <div className="text-xs text-muted-foreground font-medium">reposto{resultadoNFe.atualizados !== 1 ? "s" : ""}</div>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-3 justify-center">
          <Button onClick={resetFluxoNFe} className="gap-2">
            <Plus size={16} /> Cadastrar Nova Nota
          </Button>
          <Link to="/produtos">
            <Button variant="outline" className="gap-2">
              Ver Estoque <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ConclusaoNF;

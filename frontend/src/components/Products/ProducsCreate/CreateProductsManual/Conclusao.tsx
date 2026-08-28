import { useEffect } from "react";
import { ArrowRight, CheckCircleIcon, Plus } from "@phosphor-icons/react";
import { useProductContext } from "@/Context/ProductContext";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";

function ConclusaoManual() {
  const { produtosEmCadastro, setCurrentStep, setProdutosEmCadastro } = useProductContext();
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

  function limpaProdutosEmCadastro() {
    setCurrentStep(1);
    setProdutosEmCadastro([]);
  }

  return (
    <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
      <div className="text-center px-10 py-[60px]">
        <div className="flex itens-center justify-center mb-2">
          <CheckCircleIcon size={48} color="oklch(0.527 0.154 150.069)"/>
        </div>
        <div className="text-2xl font-bold text-foreground mb-2">
          Produtos registrados com sucesso!
        </div>
        <div className="text-sm text-muted-foreground max-w-[420px] mx-auto mb-7 leading-relaxed">
          <strong>{produtosEmCadastro.length} produtos</strong> e{" "}
          <strong>{totalQtd} unidades</strong> foram adicionados ao estoque
          manualmente.
          <br />
          Valor total cadastrado de{" "}
          <strong>
            {totalValor.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </strong>
          .
        </div>
        <div className="flex gap-2.5 justify-center">
          <Button
            onClick={limpaProdutosEmCadastro}
            size={"lg"}
            className="text-sm font-semibold border-border py-5.5!"
          >
            <Plus /> Cadastrar Mais Produtos
          </Button>
          <Link to={"/produtos"}>
            <Button
              onClick={limpaProdutosEmCadastro}
              size={"lg"}
              variant={"secondary"}
              className="text-sm font-semibold border-border py-5.5!"
            >
              Ver Estoque <ArrowRight />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ConclusaoManual;

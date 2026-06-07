import { ArrowRight, Plus } from "@phosphor-icons/react";
import { useProductContext } from "@/Context/ProductContext";
import { Link } from "react-router-dom";

function ConclusaoNF() {
  const { notaNFe, produtosEmCadastro, resetFluxoNFe, resultadoNFe } =
    useProductContext();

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
        <div className="text-5xl mb-4">✅</div>
        <div className="text-2xl font-bold text-foreground mb-2">
          NF-e registrada com sucesso!
        </div>
        <div className="text-sm text-muted-foreground max-w-[420px] mx-auto mb-5 leading-relaxed">
          <strong>{produtosEmCadastro.length} produtos</strong> e{" "}
          <strong>{totalQtd} unidades</strong> foram adicionados ao estoque.
          {notaNFe && (
            <>
              <br />
              NF-e nº <strong>{notaNFe.numero_nota}</strong> do fornecedor{" "}
              <strong>{notaNFe.fornecedor}</strong> registrada com valor total de{" "}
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

        <div className="flex gap-2.5 justify-center">
          <button
            onClick={resetFluxoNFe}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-primary text-white rounded-[10px] text-sm font-bold hover:bg-primary/90"
          >
            <Plus size={16} /> Cadastrar Nova Nota
          </button>
          <Link
            to="/produtos"
            className="inline-flex items-center gap-1.5 px-[18px] py-2.5 bg-card text-foreground border-[1.5px] border-border rounded-[10px] text-sm font-semibold hover:border-foreground"
          >
            Ver Estoque <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ConclusaoNF;

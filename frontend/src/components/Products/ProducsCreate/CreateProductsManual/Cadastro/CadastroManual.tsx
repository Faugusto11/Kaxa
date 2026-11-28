import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Plus, Package, ArrowRight } from "@phosphor-icons/react";
import { useProductContext } from "@/Context/ProductContext";
import AddProductDialog from "./AddProductDialog";
import ProductRow from "./ProductRow";
import { Link } from "react-router-dom";
import EditProductDialog from "./EditProductDialog";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";

function EmptyProductList() {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
      <div className="rounded-full bg-muted p-4">
        <Package className="size-6 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-muted-foreground">
        Nenhum produto adicionado ainda.
      </p>
      <p className="text-xs text-muted-foreground">
        Clique em <span className="font-semibold text-muted-foreground">+</span> para
        cadastrar o primeiro produto.
      </p>
    </div>
  );
}

function CadastroManual() {
  const {
    produtosEmCadastro,
    dialogOpen,
    setDialogOpen,
    setCurrentStep,
    produtoEmEdicao,
  } = useProductContext();

  const { setDirty } = useUnsavedChanges();
  const isFirstProdutosRender = useRef(true);

  useEffect(() => {
    if (isFirstProdutosRender.current) {
      isFirstProdutosRender.current = false;
      return;
    }
    setDirty(true);
  }, [produtosEmCadastro, setDirty]);

  const hasProducts = produtosEmCadastro.length > 0;

  const totalGeral = produtosEmCadastro.reduce(
    (acc, p) => acc + p.custo_produto * p.quantidade_produto || 0,
    0,
  );

  return (
    <>
      {/* ── Card principal ── */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        {/* Header — mesmo padrão do CadastroNF */}
        <div className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-border">
          <div>
            <div className="text-base font-bold text-foreground">
              Cadastro Manual de Produtos
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              Adicione os produtos um a um preenchendo as informações
              manualmente
            </div>
          </div>

          {/* Botão de adicionar no header */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-sm"
                  onClick={() => setDialogOpen(true)}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                >
                  <Plus />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left" className="text-sm">
                Adicionar produto
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Tabela de produtos */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                {[
                  { label: "#", align: "left" },
                  { label: "Nome do Produto", align: "left" },
                  { label: "Qtd.", align: "right" },
                  { label: "Valor Unit.", align: "right" },
                  { label: "EAN", align: "left" },
                  { label: "NCM", align: "left" },
                  { label: "CEST", align: "left" },
                  { label: "Total", align: "right" },
                  { label: "", align: "right" },
                ].map(({ label, align }, i) => (
                  <th
                    key={i}
                    className={`px-3.5 py-2.5 text-xs text-muted-foreground font-bold tracking-[0.4px] uppercase whitespace-nowrap border-b border-border text-${align} ${i === 7 ? "pr-2" : ""} ${i === 0 || i === 3 ? "hidden sm:table-cell" : i >= 4 && i <= 6 ? "hidden md:table-cell" : ""}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hasProducts ? (
                <>
                  {produtosEmCadastro.map((p, i) => (
                    <ProductRow key={p.id_produto} product={p} index={i} />
                  ))}
                  {/* Linha de total */}
                  <tr className="bg-muted border-t-2 border-border">
                    <td
                      colSpan={3}
                      className="px-3.5 py-2.5 text-xs font-bold text-muted-foreground uppercase tracking-wide text-right"
                    >
                      Total geral
                    </td>
                    <td className="hidden sm:table-cell" />
                    <td colSpan={3} className="hidden md:table-cell" />
                    <td className="pr-2 py-2.5 text-sm font-bold text-primary text-right whitespace-nowrap">
                      {totalGeral.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </td>
                    <td className="pr-3" />
                  </tr>
                </>
              ) : (
                <tr>
                  <td colSpan={9}>
                    <EmptyProductList />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer — mesmo padrão do CadastroNF */}
        <div className="px-4 sm:px-6 py-3 border-t border-border bg-muted flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <p className="text-sm text-muted-foreground">
            Adicione ao menos 1 produto para avançar para a próxima etapa
          </p>
          <p className="text-sm text-muted-foreground whitespace-nowrap sm:ml-4">
            Possui um arquivo XML?{" "}
            <Link
              to={"/produtos/criar/xml"}
              className="text-primary underline cursor-pointer hover:text-primary/80 transition-colors"
            >
              Importar XML
            </Link>
          </p>
        </div>
      </div>


      {/* ── Botão próximo passo ── */}
      <div className="flex flex-col sm:flex-row w-full sm:items-center justify-end gap-3 *:w-full sm:*:w-auto">
        {hasProducts && (
          <Button
            onClick={() => setCurrentStep(2)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2 px-6"
          >
            Próximo passo
            <ArrowRight className="size-4" />
          </Button>
        )}
        <Link to="/produtos">
          <Button variant="outline" className="w-full">Cancelar</Button>
        </Link>
      </div>

      {produtoEmEdicao ? (
        <EditProductDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
        />
      ) : (
        <AddProductDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}

export default CadastroManual;
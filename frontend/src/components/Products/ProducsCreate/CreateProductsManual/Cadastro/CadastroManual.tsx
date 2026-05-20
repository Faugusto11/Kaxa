import React from "react";
import { type ProductModel } from "@/model/productModel";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Plus, Package, ArrowRight, Info } from "lucide-react";
import { useProductContext } from "@/Context/ProductContext";
import AddProductDialog from "./AddProductDialog";
import ProductRow from "./ProductRow";
import { Link } from "react-router-dom";
import EditProductDialog from "./EditProductDialog";

function EmptyProductList() {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
      <div className="rounded-full bg-muted p-4">
        <Package className="size-6 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-[#6A7282]">
        Nenhum produto adicionado ainda.
      </p>
      <p className="text-xs text-[#99A1AF]">
        Clique em <span className="font-semibold text-[#6A7282]">+</span> para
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

  const hasProducts = produtosEmCadastro.length > 0;

  const totalGeral = produtosEmCadastro.reduce(
    (acc, p) => acc + p.custo_produto * p.quantidade_produto || 0,
    0,
  );

  return (
    <>
      {/* ── Card principal ── */}
      <div className="bg-white rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        {/* Header — mesmo padrão do CadastroNF */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-border">
          <div>
            <div className="text-base font-bold text-[#101828]">
              Cadastro Manual de Produtos
            </div>
            <div className="text-sm text-[#6A7282] mt-0.5">
              Adicione os produtos um a um preenchendo as informações
              manualmente
            </div>
          </div>

          {/* Botão de adicionar no header */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  onClick={() => setDialogOpen(true)}
                  className="size-8 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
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
                ].map(({ label, align }, i) => (
                  <th
                    key={label}
                    className={`px-3.5 py-2.5 text-xs text-muted-foreground font-bold tracking-[0.4px] uppercase whitespace-nowrap border-b border-border text-${align} ${i === 7 ? "pr-5" : ""}`}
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
                  <tr className="bg-[#F9FAFB] border-t-2 border-[#E5E7EB]">
                    <td
                      colSpan={7}
                      className="px-3.5 py-2.5 text-xs font-bold text-[#6A7282] uppercase tracking-wide text-right"
                    >
                      Total geral
                    </td>
                    <td className="pr-5 py-2.5 text-sm font-bold text-primary text-right whitespace-nowrap">
                      {totalGeral.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td colSpan={8}>
                    <EmptyProductList />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer — mesmo padrão do CadastroNF */}
        <div className="px-6 py-3 border-t border-border bg-[#F9FAFB] flex items-center justify-between">
          <p className="text-sm text-[#6A7282]">
            Adicione ao menos 1 produto para avançar para a próxima etapa
          </p>
          <p className="text-sm text-[#6A7282] whitespace-nowrap ml-4">
            Possui um arquivo XML?{" "}
            <Link
              to={"/produtos/criar/xml"}
              className="text-blue-500 underline cursor-pointer hover:text-blue-700 transition-colors"
            >
              Importar XML
            </Link>
          </p>
        </div>
      </div>

      {/* ── Banner informativo — mesmo padrão do CadastroNF ── */}
      <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4 mb-5">
        <div className="shrink-0 mt-0.5">
          <Info size={18} />
        </div>
        <div>
          <div className="text-sm font-bold mb-0.5">Como funciona</div>
          <div className="text-sm opacity-85 leading-relaxed">
            Adicione cada produto clicando no botão{" "}
            <span className="font-semibold">+</span>. <br/>Para editar um produto, clique com o botão esquerdo do mouse sobre ele.
          </div>
        </div>
      </div>

      {/* ── Botão próximo passo ── */}
      {hasProducts && (
        <div className="flex justify-end">
          <Button
            onClick={() => setCurrentStep(2)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2 px-6"
          >
            Próximo passo
            <ArrowRight className="size-4" />
          </Button>
        </div>
      )}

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
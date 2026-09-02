import { ArrowLeft, Package } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";
import { useCategorieContext } from "@/Context/CategoriesContext";
import ConflitoDuplicidadeDialog from "@/components/Products/ProducsCreate/ConflitoDuplicidadeDialog";

function ReadonlyTableManual({ produtos }: { produtos: ProductModel[] }) {

  const { allCategories } = useCategorieContext();

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-muted">
            {[
              "#",
              "Nome do Produto",
              "Categoria",
              "Qtd.",
              "Valor Unit.",
              "EAN",
              "NCM",
              "Total",
            ].map((h, i) => (
              <th
                key={h}
                className={`px-3.5 py-2.5 text-xs font-bold text-muted-foreground tracking-[0.4px] uppercase border-b border-border ${
                  i === 3 || i === 4 || i === 7 ? "text-right" : "text-left"
                } ${i === 7 ? "pr-5" : ""}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {produtos.map((item, idx) => (
            <tr
              key={idx}
              className="border-b border-border last:border-b-0 hover:bg-muted"
            >
              <td className="px-3.5 py-3 text-sm font-semibold text-muted-foreground">
                {idx + 1}
              </td>
              <td className="px-3.5 py-3 text-sm font-semibold text-foreground">
                {item.nome_produto}
              </td>
              <td className="px-3.5 py-3 text-sm text-muted-foreground">
                {allCategories.find((c) => c.id_categoria === item.id_categoria)?.nome_categoria || "—"}
              </td>
              <td className="px-3.5 py-3 text-sm font-bold text-foreground text-right">
                {item.quantidade_produto}
              </td>
              <td className="px-3.5 py-3 text-sm text-foreground text-right">
                {item.custo_produto.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-muted-foreground">
                {item.gtin_produto || "—"}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-muted-foreground">
                {item.ncm_produto || "—"}
              </td>
              <td className="pr-5 py-3 text-[13px] font-bold text-foreground text-right">
                {(item.custo_produto * item.quantidade_produto).toLocaleString(
                  "pt-BR",
                  { style: "currency", currency: "BRL" },
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConfirmacaoManual() {
  const {
    produtosEmCadastro,
    setCurrentStep,
    confirmarCadastroManual,
    conflitosDuplicidadeManual,
    resolverConflitosDuplicidadeManual,
    cancelarConflitosDuplicidadeManual,
  } = useProductContext();

  const totalQtd = produtosEmCadastro.reduce(
    (s, i) => s + Number(i.quantidade_produto),
    0,
  );
  const totalValor = produtosEmCadastro.reduce(
    (s, i) => s + Number(i.quantidade_produto) * i.custo_produto,
    0,
  );

  return (
    <div>

      {/* Resumo */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-border">
          <div className="text-base font-bold text-foreground">
            Resumo do Cadastro
          </div>
          <div className="text-sm text-muted-foreground mt-0.5">
            Confira os totais antes de confirmar
          </div>
        </div>
        <div className="px-6 py-5 flex gap-0">
          {[
            {
              label: "Origem",
              val: "Cadastro Manual",
              color: "text-foreground",
            },
            {
              label: "Data",
              val: new Date().toLocaleDateString("pt-BR"),
              color: "text-foreground",
            },
            {
              label: "Itens Cadastrados",
              val: String(produtosEmCadastro.length),
              color: "text-foreground",
            },
            {
              label: "Unidades Totais",
              val: `${totalQtd} un.`,
              color: "text-foreground",
            },
            {
              label: "Valor Total",
              val: totalValor.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              }),
              color: "text-primary",
            },
          ].map(({ label, val, color }, i, arr) => (
            <div
              key={label}
              className={`text-center px-4 ${
                i < arr.length - 1 ? "border-r border-border" : ""
              } ${i === 0 ? "pr-4 pl-0" : ""}`}
            >
              <div className={`text-base font-bold ${color}`}>{val}</div>
              <div className="text-sm text-muted-foreground mt-0.5 font-medium">
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabela de produtos */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-border">
          <div className="text-base font-bold text-foreground">
            Produtos a Cadastrar
          </div>
        </div>
        <ReadonlyTableManual produtos={produtosEmCadastro} />
      </div>

      {/* Ações */}
      <div className="flex w-full items-center justify-end gap-3 mb-5">
        <Button onClick={() => confirmarCadastroManual()} className="gap-2">
          <Package size={16} /> Confirmar Cadastro
        </Button>
        <Button variant="outline" onClick={() => setCurrentStep(1)}>
          <ArrowLeft size={16} /> Voltar e Editar
        </Button>
      </div>

      <ConflitoDuplicidadeDialog
        conflitos={conflitosDuplicidadeManual}
        onCancelar={cancelarConflitosDuplicidadeManual}
        onConfirmar={resolverConflitosDuplicidadeManual}
      />
    </div>
  );
}

export default ConfirmacaoManual;

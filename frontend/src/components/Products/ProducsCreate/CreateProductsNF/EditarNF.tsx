import { ArrowLeft, ArrowRight, Check, ArrowCounterClockwise } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";

function EditableTable() {
  const { produtosEmCadastro, setProdutosEmCadastro } = useProductContext();

  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground bg-transparent outline-none transition-all hover:border-border hover:bg-muted focus:border-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent";

  function updateItem<K extends keyof ProductModel>(
    index: number,
    field: K,
    value: ProductModel[K],
  ) {
    setProdutosEmCadastro((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-muted">
            {[
              "#",
              "Nome do Produto",
              "Qtd.",
              "Valor Unit.",
              "EAN",
              "NCM",
              "CEST",
              "Total",
            ].map((h, i) => (
              <th
                key={h}
                className={`px-3.5 py-2.5 text-xs font-bold text-muted-foreground tracking-[0.4px] uppercase whitespace-nowrap border-b border-border ${i === 2 || i === 3 || i === 7 ? "text-right" : "text-left"} ${i === 7 ? "pr-5" : ""}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {produtosEmCadastro.map((item, idx) => (
            <tr
              key={idx}
              className="border-b border-border last:border-b-0 hover:bg-muted"
            >
              <td className="px-3.5 py-0">
                <div className="py-2.5 text-[12px] font-semibold text-muted-foreground">
                  {idx + 1}
                </div>
              </td>
              <td>
                <div className="px-3.5 py-2 flex items-center min-w-[200px]">
                  <input
                    className={inputBase}
                    value={item.nome_produto}
                    onChange={(e) =>
                      updateItem(idx, "nome_produto", e.target.value)
                    }
                  />
                </div>
              </td>
              <td>
                <div className="py-2 flex items-center justify-end">
                  <input
                    className={`${inputBase} text-right max-w-[72px]`}
                    type="number"
                    min={1}
                    value={item.quantidade_produto}
                    onChange={(e) =>
                      updateItem(
                        idx,
                        "quantidade_produto",
                        Math.max(1, Number(e.target.value)),
                      )
                    }
                  />
                </div>
              </td>
              <td>
                <div className="px-3.5 py-2 flex items-center justify-end">
                  <input
                    className={`${inputBase} text-right max-w-[90px]`}
                    type="number"
                    min={0}
                    step={0.01}
                    value={item.custo_produto}
                    onChange={(e) =>
                      updateItem(idx, "custo_produto", Number(e.target.value))
                    }
                  />
                </div>
              </td>
              {(["gtin_produto", "ncm_produto", "cest_produto"] as const).map(
                (field) => (
                  <td key={field}>
                    <div className="px-3.5 py-2 flex items-center">
                      <input
                        className={`${inputBase} font-mono text-sm min-w-[100px]`}
                        value={item[field] ?? ""}
                        onChange={(e) =>
                          updateItem(
                            idx,
                            field,
                            e.target.value || undefined,
                          )
                        }
                      />
                    </div>
                  </td>
                ),
              )}
              <td>
                <div className="pr-5 py-2.5 text-sm font-bold text-foreground whitespace-nowrap text-right">
                  {(item.custo_produto * item.quantidade_produto).toLocaleString(
                    "pt-BR",
                    { style: "currency", currency: "BRL" },
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EditarNF() {
  const { notaNFe, setCurrentStep, restaurarItensNFe } =
    useProductContext();

  const valorFormatado = notaNFe?.valor_total?.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  return (
    <div>
      <div className="flex items-start gap-3 bg-primary/10 border-[1.5px] border-primary/30 text-primary rounded-xl px-[18px] py-4 mb-5">
        <div className="text-lg flex-shrink-0 mt-0.5">✏️</div>
        <div>
          <div className="text-sm font-bold mb-0.5">
            Revise antes de confirmar
          </div>
          <div className="text-sm opacity-85 leading-relaxed">
            Todos os campos dos itens são editáveis. Clique em qualquer célula
            para corrigir dados da nota antes de cadastrar no estoque.
          </div>
        </div>
      </div>

      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 flex items-center justify-between border-b border-border">
          <div>
            <div className="text-base font-bold text-foreground">
              📄 Informações da Nota
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              Chave: {notaNFe?.codigo_nfe}
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-700 rounded-full px-2.5 py-1 text-xs font-bold">
            <Check size={12} /> Nota Válida
          </span>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-3 gap-3.5">
            {[
              {
                label: "Razão Social do Fornecedor",
                val: notaNFe?.fornecedor ?? "—",
              },
              {
                label: "CNPJ Emissor",
                val: notaNFe?.cnpj_fornecedor ?? "—",
                mono: true,
              },
              {
                label: "Data de Emissão",
                val: notaNFe?.data_emissao
                  ? new Date(notaNFe.data_emissao + "T00:00:00").toLocaleDateString("pt-BR")
                  : "—",
              },
              {
                label: "Número da Nota",
                val: notaNFe?.numero_nota ?? "—",
                mono: true,
              },
              { label: "Valor Total", val: valorFormatado ?? "—", green: true },
              {
                label: "Qtd. de Itens",
                val: `${notaNFe?.itens?.length ?? 0} itens`,
              },
            ].map(({ label, val, mono, green }) => (
              <div
                key={label}
                className="bg-muted rounded-[10px] px-4 py-3.5"
              >
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-[0.4px] mb-1">
                  {label}
                </div>
                <div
                  className={`text-sm font-bold leading-snug ${green ? "text-primary" : "text-foreground"} ${mono ? "font-mono tracking-[0.3px]" : ""}`}
                >
                  {val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 flex items-center justify-between border-b border-border">
          <div>
            <div className="text-base font-bold text-foreground">
              📦 Itens da Nota
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              Edite diretamente na tabela para corrigir inconsistências
            </div>
          </div>
          <button
            onClick={restaurarItensNFe}
            className="inline-flex items-center gap-1.5 px-3.5 py-[7px] border-[1.5px] border-border bg-card rounded-[9px] text-sm font-semibold text-muted-foreground hover:border-[#101828] hover:text-foreground"
          >
            <ArrowCounterClockwise size={14} /> Restaurar Original
          </button>
        </div>
        <EditableTable />
      </div>

      <div className="flex gap-2.5 mb-5">
        <Button
          onClick={() => setCurrentStep(1)}
          size={"lg"}
          variant={"destructive"}
          className="text-sm font-semibold bg-card border-border"
        >
          <ArrowLeft /> Cancelar e Reconsultar
        </Button>
        <Button
          onClick={() => setCurrentStep(3)}
          size={"lg"}
          className="text-sm font-semibold border-border"
        >
          Prosseguir para Confirmação <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

export default EditarNF;

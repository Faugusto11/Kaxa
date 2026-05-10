import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Check, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";

function EditableTable() {
  const { nf, NOTA, produtosEmCadastro, setProdutosEmCadastro } =
    useProductContext();

  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-[#101828] bg-transparent outline-none transition-all hover:border-[#E5E7EB] hover:bg-[#F4F6F8] focus:border-blue-500 focus:bg-white focus:shadow-[0_0_0_3px_rgba(59,130,246,0.08)] border-transparent";

  const [itensNota, setItensNota] = useState(NOTA.produtos);

  function handleItemNameChange(index: number, value: string) {
    const novosItens = produtosEmCadastro;
    novosItens[index].nome_produto = value;
    setProdutosEmCadastro(novosItens);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-[#F4F6F8]">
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
                className={`px-3.5 py-2.5 text-xs font-bold text-[#6A7282] tracking-[0.4px] uppercase whitespace-nowrap border-b border-[#E5E7EB] ${i === 2 || i === 3 || i === 7 ? "text-right" : "text-left"} ${i === 7 ? "pr-5" : ""}`}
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
              className="border-b border-[#E5E7EB] last:border-b-0 hover:bg-[#FAFBFC]"
            >
              <td className="px-3.5 py-0">
                <div className="py-2.5 text-[12px] font-semibold text-[#99A1AF]">
                  {idx + 1}
                </div>
              </td>
              <td>
                <div className="px-3.5 py-2 flex items-center min-w-[200px]">
                  <input
                    className={inputBase}
                    value={item.nome_produto}
                    onChange={(e) => handleItemNameChange(idx, e.target.value)}
                  />
                  <div className="w-[5px] h-[5px] rounded-full bg-amber-400 ml-1.5 flex-shrink-0 opacity-0" />
                </div>
              </td>
              <td>
                <div className="py-2 flex items-center justify-end">
                  <input
                    className={`${inputBase} text-right max-w-[72px]`}
                    defaultValue={item.quantidade_produto}
                  />
                </div>
              </td>
              <td>
                <div className="px-3.5 py-2 flex items-center justify-end">
                  <input
                    className={`${inputBase} text-right max-w-[90px]`}
                    type="number"
                    defaultValue={item.custo_produto.toFixed(2)}
                  />
                  <div className="w-[5px] h-[5px] rounded-full bg-amber-400 ml-1.5 flex-shrink-0 opacity-0" />
                </div>
              </td>
              {(["gtin_produto", "ncm_produto", "cest_produto"] as const).map(
                (field) => (
                  <td key={field}>
                    <div className="px-3.5 py-2 flex items-center">
                      <input
                        className={`${inputBase} font-mono text-sm min-w-[100px]`}
                        defaultValue={item[field]}
                      />
                      <div className="w-[5px] h-[5px] rounded-full bg-amber-400 ml-1.5 flex-shrink-0 opacity-0" />
                    </div>
                  </td>
                ),
              )}
              <td>
                <div className="pr-5 py-2.5 text-sm font-bold text-[#101828] whitespace-nowrap text-right">
                  {(
                    item.custo_produto * item.quantidade_produto
                  ).toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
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
  const { nf, NOTA, setCurrentStep } = useProductContext();

  return (
    <div>
      <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4 mb-5">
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

      <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden mb-5">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#E5E7EB]">
          <div>
            <div className="text-base font-bold text-[#101828]">
              📄 Informações da Nota
            </div>
            <div className="text-sm text-[#6A7282] mt-0.5">Chave: {nf}</div>
          </div>
          <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-700 rounded-full px-2.5 py-1 text-xs font-bold">
            <Check size={12} /> Nota Válida · Sefaz
          </span>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-3 gap-3.5">
            {[
              { label: "Razão Social do Fornecedor", val: NOTA.razao },
              { label: "CNPJ Emissor", val: NOTA.cnpj, mono: true },
              { label: "Data de Emissão", val: NOTA.data },
              { label: "Número da Nota", val: NOTA.numero, mono: true },
              { label: "Valor Total", val: NOTA.valor, green: true },
              { label: "Qtd. de Itens", val: `${NOTA.produtos?.length} itens` },
            ].map(({ label, val, mono, green }) => (
              <div
                key={label}
                className="bg-[#F4F6F8] rounded-[10px] px-4 py-3.5"
              >
                <div className="text-xs text-[#6A7282] font-medium uppercase tracking-[0.4px] mb-1">
                  {label}
                </div>
                <div
                  className={`text-sm font-bold leading-snug ${green ? "text-[#00A63E]" : "text-[#101828]"} ${mono ? "font-mono tracking-[0.3px]" : ""}`}
                >
                  {val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden mb-5">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#E5E7EB]">
          <div>
            <div className="text-base font-bold text-[#101828]">
              📦 Itens da Nota
            </div>
            <div className="text-sm text-[#6A7282] mt-0.5">
              Edite diretamente na tabela para corrigir inconsistências
            </div>
          </div>
          <button className="inline-flex items-center gap-1.5 px-3.5 py-[7px] border-[1.5px] border-[#E5E7EB] bg-white rounded-[9px] text-sm font-semibold text-[#6A7282] hover:border-[#101828] hover:text-[#101828]">
            <RefreshCcw /> Restaurar Original
          </button>
        </div>
        <EditableTable />
      </div>

      <div className="flex gap-2.5 mb-5">
        <Button
          onClick={() => setCurrentStep(1)}
          size={"lg"}
          variant={"destructive"}
          className="text-sm font-semibold bg-white border-border"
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

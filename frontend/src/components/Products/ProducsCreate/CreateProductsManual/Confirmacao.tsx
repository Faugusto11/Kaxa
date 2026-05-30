import React from "react";
import { ArrowLeft, PackagePlus } from "lucide-react";
import { useProductContext } from "@/Context/ProductContext";
import type { ProductModel } from "@/model/productModel";
import { useCategorieContext } from "@/Context/CategoriesContext";

function ReadonlyTableManual({ produtos }: { produtos: ProductModel[] }) {

  const { allCategories } = useCategorieContext();

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-[#F4F6F8]">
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
                className={`px-3.5 py-2.5 text-xs font-bold text-[#6A7282] tracking-[0.4px] uppercase border-b border-[#E5E7EB] ${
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
              className="border-b border-[#E5E7EB] last:border-b-0 hover:bg-[#FAFBFC]"
            >
              <td className="px-3.5 py-3 text-sm font-semibold text-[#99A1AF]">
                {idx + 1}
              </td>
              <td className="px-3.5 py-3 text-sm font-semibold text-[#101828]">
                {item.nome_produto}
              </td>
              <td className="px-3.5 py-3 text-sm text-[#6A7282]">
                {allCategories.find((c) => c.id_categoria === item.id_categoria)?.nome_categoria || "—"}
              </td>
              <td className="px-3.5 py-3 text-sm font-bold text-[#101828] text-right">
                {item.quantidade_produto}
              </td>
              <td className="px-3.5 py-3 text-sm text-[#101828] text-right">
                {item.custo_produto.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-[#6A7282]">
                {item.gtin_produto || "—"}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-[#6A7282]">
                {item.ncm_produto || "—"}
              </td>
              <td className="pr-5 py-3 text-[13px] font-bold text-[#101828] text-right">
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
  const { produtosEmCadastro, setCurrentStep, confirmarCadastroManual } =
    useProductContext();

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
      {/* Banner de aviso */}
      <div className="flex items-start gap-3 bg-amber-50 border-[1.5px] border-amber-200 text-amber-700 rounded-xl px-[18px] py-4 mb-5">
        <div className="text-lg flex-shrink-0 mt-0.5">⚠️</div>
        <div>
          <div className="text-sm font-bold mb-0.5">
            Revisão final antes do cadastro
          </div>
          <div className="text-sm opacity-85 leading-relaxed">
            Ao confirmar, todos os produtos inseridos manualmente serão
            registrados no estoque. Verifique os dados abaixo antes de
            prosseguir.
          </div>
        </div>
      </div>

      {/* Resumo */}
      <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <div className="text-base font-bold text-[#101828]">
            ✅ Resumo do Cadastro
          </div>
          <div className="text-sm text-[#6A7282] mt-0.5">
            Confira os totais antes de confirmar
          </div>
        </div>
        <div className="px-6 py-5 flex gap-0">
          {[
            {
              label: "Origem",
              val: "Cadastro Manual",
              color: "text-[#101828]",
            },
            {
              label: "Data",
              val: new Date().toLocaleDateString("pt-BR"),
              color: "text-[#101828]",
            },
            {
              label: "Itens Cadastrados",
              val: String(produtosEmCadastro.length),
              color: "text-blue-500",
            },
            {
              label: "Unidades Totais",
              val: `${totalQtd} un.`,
              color: "text-[#101828]",
            },
            {
              label: "Valor Total",
              val: totalValor.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              }),
              color: "text-[#00A63E]",
            },
          ].map(({ label, val, color }, i, arr) => (
            <div
              key={label}
              className={`text-center px-4 ${
                i < arr.length - 1 ? "border-r border-[#E5E7EB]" : ""
              } ${i === 0 ? "pr-4 pl-0" : ""}`}
            >
              <div className={`text-base font-bold ${color}`}>{val}</div>
              <div className="text-sm text-[#6A7282] mt-0.5 font-medium">
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabela de produtos */}
      <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <div className="text-base font-bold text-[#101828]">
            📋 Produtos a Cadastrar
          </div>
        </div>
        <ReadonlyTableManual produtos={produtosEmCadastro} />
      </div>

      {/* Ações */}
      <div className="flex gap-2.5 items-center mb-5">
        <button
          onClick={() => setCurrentStep(1)}
          className="inline-flex items-center gap-1.5 px-[18px] py-2.5 bg-white text-[#101828] border-[1.5px] border-[#E5E7EB] rounded-[10px] text-sm font-semibold hover:border-[#101828]"
        >
          <ArrowLeft size={16} /> Voltar e Editar
        </button>
        <button
          onClick={() => confirmarCadastroManual()}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#00A63E] text-white rounded-[10px] text-sm font-bold shadow-[0_4px_16px_rgba(0,166,62,0.3)] hover:bg-[#009435]"
        >
          <PackagePlus size={16} /> Confirmar Cadastro
        </button>
      </div>
    </div>
  );
}

export default ConfirmacaoManual;

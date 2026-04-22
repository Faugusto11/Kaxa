import React from "react";
import { useProductContext } from "../../../Context/ProductContext";
import { IconArrowRight, IconPlus } from "../../Icons/Icons";
import { fmtBrl } from "../../../utils/formatR$";

function Step4() {
  const { NOTA } = useProductContext();
  
  const totalQtd = NOTA.produtos.reduce((s, i) => s + i.qty, 0);
  const totalValor = NOTA.produtos.reduce((s, i) => s + i.qty * i.unit, 0);

  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden">
      <div className="text-center px-10 py-[60px]">
        <div className="text-5xl mb-4">✅</div>
        <div className="text-2xl font-bold text-[#101828] mb-2">
          NF-e registrada com sucesso!
        </div>
        <div className="text-sm text-[#6A7282] max-w-[420px] mx-auto mb-7 leading-relaxed">
          <strong>{NOTA.produtos.length} produtos</strong> e{" "}
          <strong>{totalQtd} unidades</strong> foram adicionados ao estoque.
          <br />
          NF-e nº {NOTA.numero} do fornecedor <strong>{NOTA.razao}</strong>{" "}
          registrada com valor total de <strong>{fmtBrl(totalValor)}</strong>.
        </div>
        <div className="flex gap-2.5 justify-center">
          <button className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#00A63E] text-white rounded-[10px] text-sm font-bold hover:bg-[#009435]">
            <IconPlus /> Cadastrar Nova Nota
          </button>
          <button className="inline-flex items-center gap-1.5 px-[18px] py-2.5 bg-white text-[#101828] border-[1.5px] border-[#E5E7EB] rounded-[10px] text-sm font-semibold hover:border-[#101828]">
            Ver Estoque <IconArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}

export default Step4;

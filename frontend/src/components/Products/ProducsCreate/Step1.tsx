import React from "react";
import { useProductContext } from "../../../Context/ProductContext";
import { IconSearch } from "../../Icons/Icons";

/* ── STEP 1: CONSULTA ── */
function Step1() {
  const { nf, setNf } = useProductContext();

  return (
    <div>
      <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden mb-5">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#E5E7EB]">
          <div>
            <div className="text-base font-bold text-[#101828]">
              🔍 Consultar Nota Fiscal Eletrônica
            </div>
            <div className="text-sm text-[#6A7282] mt-0.5">
              Informe a chave de acesso de 44 dígitos para buscar a NF-e na
              Sefaz
            </div>
          </div>
        </div>
        <div className="p-6">
          <label className="block text-sm font-bold text-[#101828] mb-1.5">
            Chave de Acesso da NF-e
          </label>
          <div className="flex gap-2.5 items-start">
            <input
              type="text"
              value={nf}
              onChange={(e) => setNf(e.target.value)}
              placeholder="0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 0000"
              maxLength={44}
              className="flex-1 px-4 py-3 border-[1.5px] border-[#E5E7EB] rounded-[10px] text-sm font-medium text-[#101828] bg-white outline-none tracking-[0.5px] placeholder:text-[#99A1AF] placeholder:font-normal placeholder:tracking-normal focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)]"
            />
            <button className="inline-flex items-center gap-1.5 px-5 py-3 bg-[#00A63E] text-white rounded-[10px] text-sm font-bold whitespace-nowrap hover:bg-[#009435]">
              <IconSearch /> Consultar Nota
            </button>
          </div>
          <div className="text-sm text-[#6A7282] mt-1.5 w-full flex justify-between">
            <p>
              A chave pode ser lida pelo QR Code da DANFE ou copiada do XML da
              nota.
            </p>
            <p>Não possui a chave de acesso? <span  className="text-blue-500 underline cursor-pointer">Clique aqui</span></p>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4">
        <div className="text-lg flex-shrink-0 mt-0.5">ℹ️</div>
        <div>
          <div className="text-sm font-bold mb-0.5">Como funciona</div>
          <div className="text-sm opacity-85 leading-relaxed">
            Após informar a chave, o sistema consultará a Sefaz em tempo real,
            retornará os dados da nota e seus itens para revisão antes do
            cadastro no estoque.
          </div>
        </div>
      </div>
    </div>
  );
}

export default Step1;

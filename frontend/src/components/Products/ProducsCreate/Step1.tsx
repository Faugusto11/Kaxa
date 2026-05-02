import React, { useState } from "react";
import { useProductContext } from "../../../Context/ProductContext";
import { IconSearch } from "../../Icons/Icons";
import { Info, Search } from "lucide-react";

/* ── STEP 1: CONSULTA ── */
function Step1() {
  const [semNotaFiscal, setSemNotaFiscal] = useState(false);

  return semNotaFiscal ? <ConsultaSemNotaFiscal setSemNotaFiscal={setSemNotaFiscal}/> : <ConsultaComNotaFiscal setSemNotaFiscal={setSemNotaFiscal} />;
}

interface Step1Props {
  setSemNotaFiscal: React.Dispatch<React.SetStateAction<boolean>>;
}

function ConsultaComNotaFiscal({ setSemNotaFiscal }: Step1Props) {
  const { nf, setNf } = useProductContext();

  return (
    <>
      <div className="bg-white rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 flex items-center justify-between border-b border-border">
          <div>
            <div className="text-base font-bold text-[#101828]">
              Consultar Nota Fiscal Eletrônica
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
              className="flex-1 px-4 py-3 border-[1.5px] border-border rounded-[10px] text-sm font-medium text-foreground bg-background outline-none tracking-[0.5px] placeholder:text-muted-foreground placeholder:font-normal placeholder:tracking-normal focus:border-blue-500"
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
            <p>
              Não possui a chave de acesso?{" "}
              <span
                onClick={() => setSemNotaFiscal(true)}
                className="text-blue-500 underline cursor-pointer"
              >
                Clique aqui
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4">
        <div className="text-lg shrink-0 mt-0.5"><Info size={18}/></div>
        <div>
          <div className="text-sm font-bold mb-0.5">Como funciona</div>
          <div className="text-sm opacity-85 leading-relaxed">
            Após informar a chave, o sistema consultará a Sefaz em tempo real,
            retornará os dados da nota e seus itens para revisão antes do
            cadastro no estoque.
          </div>
        </div>
      </div>
    </>
  );
}

function ConsultaSemNotaFiscal({ setSemNotaFiscal }: Step1Props) {
  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-[#101828] outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-white focus:shadow-[0_0_0_3px_rgba(59,130,246,0.08)] border-transparent";

  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#E5E7EB] overflow-hidden mb-5 py-6 px-6">
      <div className="overflow-x-auto min-h-75">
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
                  className={`px-3.5 py-2.5 text-xs font-bold text-[#6A7282] tracking-[0.4px] uppercase whitespace-nowrap border-b border-[#E5E7EB] ${i === 2 || i === 3 || i === 7 ? "text-right" : "text-left"} ${i === 7 ? "pr-5" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-secondary-foreground last:border-b-0">
              <td className="px-3.5 py-0">
                <div className="py-2.5 text-[12px] font-semibold text-[#99A1AF]">
                  <input className={inputBase} />
                </div>
              </td>
              <td>
                <div className="px-3.5 py-2 flex items-center min-w-[200px]">
                  <input className={inputBase} />
                </div>
              </td>
              <td>
                <div className="py-2 flex items-center justify-end">
                  <input
                    className={`${inputBase} text-right max-w-[72px]`}
                    type="number"
                  />
                </div>
              </td>
              <td>
                <div className="px-3.5 py-2 flex items-center justify-end">
                  <input
                    className={`${inputBase} text-right max-w-[90px]`}
                    type="number"
                  />
                  <div className="w-[5px] h-[5px] rounded-full bg-amber-400 ml-1.5 flex-shrink-0 opacity-0" />
                </div>
              </td>
              {(["ean", "ncm", "cest"] as const).map((field) => (
                <td key={field}>
                  <div className="px-3.5 py-2 flex items-center">
                    <input
                      className={`${inputBase} font-mono text-sm min-w-[100px]`}
                    />
                    <div className="w-[5px] h-[5px] rounded-full bg-amber-400 ml-1.5 flex-shrink-0 opacity-0" />
                  </div>
                </td>
              ))}
              <td>
                <div className="pr-5 py-2.5 text-sm font-bold text-[#101828] whitespace-nowrap text-right">
                  <input className={inputBase} />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="text-sm text-[#6A7282] mt-1.5 w-full flex justify-between">
        <p>
          A chave pode ser lida pelo QR Code da DANFE ou copiada do XML da nota.
        </p>
        <p>
          Possui a chave de acesso?{" "}
          <span
            onClick={() => setSemNotaFiscal(false)}
            className="text-blue-500 underline cursor-pointer"
          >
            Clique aqui
          </span>
        </p>
      </div>
    </div>
  );
}

export default Step1;

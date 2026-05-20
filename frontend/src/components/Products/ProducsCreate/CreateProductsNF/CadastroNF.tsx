import { useProductContext } from "@/Context/ProductContext";
import { FileUp, Info, Loader2, Search } from "lucide-react";
import { Link } from "react-router-dom";

function CadastroNF() {
  const {
    nf,
    setNf,
    consultarNFe,
    isConsultandoNFe,
    erroConsultaNFe,
    sugerirXml,
  } = useProductContext();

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
              onKeyDown={(e) =>
                e.key === "Enter" && !isConsultandoNFe && consultarNFe()
              }
              placeholder="0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 0000"
              maxLength={54}
              disabled={isConsultandoNFe}
              className="flex-1 px-4 py-3 border-[1.5px] border-border rounded-[10px] text-sm font-medium text-foreground bg-background outline-none tracking-[0.5px] placeholder:text-muted-foreground placeholder:font-normal placeholder:tracking-normal focus:border-blue-500 disabled:opacity-60"
            />
            <button
              onClick={consultarNFe}
              disabled={isConsultandoNFe}
              className="inline-flex items-center gap-1.5 px-5 py-3 bg-[#00A63E] text-white rounded-[10px] text-sm font-bold whitespace-nowrap hover:bg-[#009435] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isConsultandoNFe ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Consultando…
                </>
              ) : (
                <>
                  <Search size={18} /> Consultar Nota
                </>
              )}
            </button>
          </div>

          {/* Erro genérico */}
          {erroConsultaNFe && !sugerirXml && (
            <div className="mt-3 flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              <span className="font-bold shrink-0">Erro:</span>
              <span>{erroConsultaNFe}</span>
            </div>
          )}

          {/* Sugestão de XML quando a Sefaz retorna só o resumo */}
          {sugerirXml && (
            <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-4 flex items-start gap-3">
              <FileUp size={20} className="text-amber-500 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-bold text-amber-800 mb-1">
                  A Sefaz retornou apenas o resumo desta nota
                </p>
                <p className="text-sm text-amber-700 leading-relaxed mb-3">
                  Quando o CNPJ configurado é o <strong>destinatário</strong>,
                  a Sefaz distribui somente o cabeçalho — sem os itens. Para
                  cadastrar os produtos, solicite o arquivo{" "}
                  <strong>.xml</strong> ao fornecedor e use o cadastro via XML.
                </p>
                <Link
                  to="/produtos/criar/xml"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-[8px] text-sm font-bold"
                >
                  <FileUp size={15} /> Cadastrar via XML
                </Link>
              </div>
            </div>
          )}

          <div className="text-sm text-[#6A7282] mt-1.5 w-full flex justify-between">
            <p>
              A chave pode ser lida pelo QR Code da DANFE ou copiada do XML da
              nota.
            </p>
            <p>
              Não possui a chave de acesso?{" "}
              <Link
                to="/produtos/criar/manual"
                className="text-blue-500 underline cursor-pointer"
              >
                Clique aqui
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4">
        <div className="text-lg shrink-0 mt-0.5">
          <Info size={18} />
        </div>
        <div>
          <div className="text-sm font-bold mb-0.5">Como funciona</div>
          <div className="text-sm opacity-85 leading-relaxed">
            Após informar a chave, o sistema consultará a Sefaz em tempo real e
            retornará os dados completos da nota para revisão. Funciona quando o
            CNPJ configurado é o <strong>emissor</strong> da nota.
          </div>
        </div>
      </div>
    </>
  );
}

export default CadastroNF;

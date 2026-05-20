import { useProductContext } from "@/Context/ProductContext";
import { FileUp, Info, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";

function CadastroXML() {
  const { uploadXmlNFe, isConsultandoNFe, erroConsultaNFe } =
    useProductContext();

  const inputRef = useRef<HTMLInputElement>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);

  function processarArquivo(file: File) {
    if (!file.name.endsWith(".xml")) {
      alert("Selecione um arquivo .xml");
      return;
    }
    setNomeArquivo(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const xmlString = e.target?.result as string;
      uploadXmlNFe(xmlString);
    };
    reader.readAsText(file, "utf-8");
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processarArquivo(file);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setArrastando(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processarArquivo(file);
  }

  return (
    <>
      <div className="bg-white rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-border">
          <div className="text-base font-bold text-[#101828]">
            Importar NF-e via Arquivo XML
          </div>
          <div className="text-sm text-[#6A7282] mt-0.5">
            Envie o arquivo .xml fornecido pelo seu fornecedor para extrair os
            itens e cadastrá-los no estoque
          </div>
        </div>

        <div className="p-6">
          <input
            ref={inputRef}
            type="file"
            accept=".xml"
            className="hidden"
            onChange={onInputChange}
          />

          <div
            onClick={() => !isConsultandoNFe && inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={onDrop}
            className={`border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center gap-3 transition-colors
              ${arrastando ? "border-blue-400 bg-blue-50" : "border-[#E5E7EB] hover:border-[#101828] hover:bg-[#FAFBFC]"}
              ${isConsultandoNFe ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
          >
            {isConsultandoNFe ? (
              <>
                <Loader2 size={40} className="animate-spin text-[#6A7282]" />
                <p className="text-sm font-semibold text-[#6A7282]">
                  Processando XML…
                </p>
              </>
            ) : nomeArquivo ? (
              <>
                <FileUp size={40} className="text-[#00A63E]" />
                <p className="text-base font-bold text-[#101828]">
                  {nomeArquivo}
                </p>
                <p className="text-sm text-[#6A7282]">
                  Clique para trocar o arquivo
                </p>
              </>
            ) : (
              <>
                <Upload size={40} className="text-[#6A7282]" />
                <p className="text-base font-bold text-[#101828]">
                  Arraste o arquivo aqui ou clique para selecionar
                </p>
                <p className="text-sm text-[#99A1AF]">
                  Somente arquivos .xml de NF-e (procNFe)
                </p>
              </>
            )}
          </div>

          {erroConsultaNFe && (
            <div className="mt-4 flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              <span className="font-bold shrink-0">Erro:</span>
              <span>{erroConsultaNFe}</span>
            </div>
          )}

          <p className="text-sm text-[#6A7282] mt-3">
            Prefere usar a chave de acesso?{" "}
            <Link
              to="/produtos/criar/nf"
              className="text-blue-500 underline cursor-pointer"
            >
              Consultar via Sefaz
            </Link>
            {" · "}
            <Link
              to="/produtos/criar/manual"
              className="text-blue-500 underline cursor-pointer"
            >
              Cadastro manual
            </Link>
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4">
        <div className="shrink-0 mt-0.5">
          <Info size={18} />
        </div>
        <div>
          <div className="text-sm font-bold mb-0.5">Como funciona</div>
          <div className="text-sm opacity-85 leading-relaxed">
            O arquivo XML é processado localmente pelo sistema — não há consulta
            à Sefaz. Os itens são extraídos diretamente do arquivo para revisão
            antes do cadastro no estoque. Solicite o <strong>.xml</strong> da
            NF-e ao seu fornecedor.
          </div>
        </div>
      </div>
    </>
  );
}

export default CadastroXML;

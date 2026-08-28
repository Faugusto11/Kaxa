import { useProductContext } from "@/Context/ProductContext";
import { FileArrowUp, CircleNotch, UploadSimple, Warning } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";

function CadastroXML() {
  const { uploadXmlNFe, isConsultandoNFe } = useProductContext();
  const { setDirty } = useUnsavedChanges();

  const inputRef = useRef<HTMLInputElement>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [erroLocal, setErroLocal] = useState<string | null>(null);

  function processarArquivo(file: File) {
    if (!file.name.endsWith(".xml")) {
      setErroLocal("Selecione um arquivo .xml");
      return;
    }
    setErroLocal(null);
    setNomeArquivo(file.name);
    setDirty(true);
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
    <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
      <div className="px-6 py-4 border-b border-border">
        <div className="text-base font-bold text-foreground">
          Importar NF-e via Arquivo XML
        </div>
        <div className="text-sm text-muted-foreground mt-0.5">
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
          onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
          onDragLeave={() => setArrastando(false)}
          onDrop={onDrop}
          className={`border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center gap-3 transition-colors
            ${arrastando ? "border-primary/60 bg-primary/10" : "border-border hover:border-foreground hover:bg-muted"}
            ${isConsultandoNFe ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
        >
          {isConsultandoNFe ? (
            <>
              <CircleNotch size={40} className="animate-spin text-muted-foreground" />
              <p className="text-sm font-semibold text-muted-foreground">
                Processando XML…
              </p>
            </>
          ) : nomeArquivo ? (
            <>
              <FileArrowUp size={40} className="text-primary" />
              <p className="text-base font-bold text-foreground">{nomeArquivo}</p>
              <p className="text-sm text-muted-foreground">Clique para trocar o arquivo</p>
            </>
          ) : (
            <>
              <UploadSimple size={40} className="text-muted-foreground" />
              <p className="text-base font-bold text-foreground">
                Arraste o arquivo aqui ou clique para selecionar
              </p>
              <p className="text-sm text-muted-foreground">Somente arquivos .xml de NF-e</p>
            </>
          )}
        </div>

        {erroLocal && (
          <div className="mt-4 flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3">
            <Warning size={16} className="text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-sm text-destructive font-medium">{erroLocal}</p>
          </div>
        )}

        <div className="flex items-center justify-between mt-3">
          <p className="text-sm text-muted-foreground">
            Prefere cadastrar manualmente?{" "}
            <Link to="/produtos/criar/manual" className="text-primary underline hover:text-primary/80">
              Cadastro manual
            </Link>
          </p>
          <Link to="/produtos">
            <Button variant="outline" type="button">Cancelar</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default CadastroXML;

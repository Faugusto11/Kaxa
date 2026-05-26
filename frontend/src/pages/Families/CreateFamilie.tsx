import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, ArrowLeft, Info, TrashIcon } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import { useProductContext } from "@/Context/ProductContext";

const CreateFamilie = () => {
  const navigate = useNavigate();
  const { allProducts } = useProductContext();
  const { adicionarFamilia } = useFamiliesContext();

  const [nomeFamilia, setNomeFamilia] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [produtos, setProdutos] = useState([{ id: Date.now(), produtoId: "" }]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeFamilia.trim()) {
      toast.error("Informe o nome da família.");
      return;
    }
    setSalvando(true);
    try {
      const idsProdutos = produtos
        .map((p) => Number(p.produtoId))
        .filter((id) => !isNaN(id) && id > 0);
      await adicionarFamilia(nomeFamilia.trim(), idsProdutos);
      toast.success("Família cadastrada com sucesso!");
      navigate("/familias");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao cadastrar família.");
    } finally {
      setSalvando(false);
    }
  };

  const addProductRow = () => {
    setProdutos([...produtos, { id: Date.now(), produtoId: "" }]);
  };

  const removeProductRow = (id: number) => {
    setProdutos(produtos.filter((p) => p.id !== id));
  };

  const updateProductRow = (id: number, value: string) => {
    setProdutos(
      produtos.map((p) => (p.id === id ? { ...p, produtoId: value } : p)),
    );
  };

  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-[#101828] outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-white focus:shadow-[0_0_0_3px_rgba(59,130,246,0.08)] border-transparent";

  return (
    <div className="bg-slate-50 min-h-screen">
      <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
        <header className="mb-8 flex items-center gap-4">
          <Link to="/familias">
            <Button
              variant="outline"
              size="icon"
              className="rounded-xl h-10 w-10"
            >
              <ArrowLeft size={18} />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              Cadastrar Família
            </h1>
            <p className="text-sm md:text-base text-slate-500 mt-1">
              Crie uma nova família e associe produtos a ela.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col gap-2 border-b border-border">
              <div className="text-base font-bold text-[#101828]">
                Informações da Família
              </div>
              <div className="text-sm text-[#6A7282]">
                Defina o nome da família para agrupamento.
              </div>
            </div>
            <div className="px-6 py-5">
              <div className="space-y-1.5 max-w-md">
                <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                  Nome da Família <span className="text-red-400">*</span>
                </Label>
                <input
                  className={inputBase}
                  placeholder="Ex: Roupas de Inverno"
                  value={nomeFamilia}
                  onChange={(e) => setNomeFamilia(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-border">
              <div>
                <div className="text-base font-bold text-[#101828]">
                  Produtos da Família
                </div>
                <div className="text-sm text-[#6A7282] mt-0.5">
                  Vincule produtos existentes a esta família.
                </div>
              </div>
              <Button
                type="button"
                onClick={addProductRow}
                className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
              >
                <Plus size={18} />
                Adicionar Produto
              </Button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {produtos.map((produto, index) => (
                <div
                  key={produto.id}
                  className="flex items-end gap-4 p-4 border border-slate-100 rounded-xl bg-slate-50/50"
                >
                  <div className="flex-1 space-y-1.5">
                    <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                      Selecione o Produto {index + 1}
                    </Label>
                    <Select
                      value={produto.produtoId}
                      onValueChange={(val) => updateProductRow(produto.id, val)}
                    >
                      <SelectTrigger className="w-full bg-white h-10">
                        <SelectValue placeholder="Escolha um produto..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {allProducts.map((p) => (
                            <SelectItem key={p.id_produto} value={String(p.id_produto)}>
                              {p.nome_produto}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                  {produtos.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => removeProductRow(produto.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 h-10 px-3"
                    >
                      <TrashIcon size={18} />
                    </Button>
                  )}
                </div>
              ))}

              <div className="flex items-start gap-3 bg-blue-50 border-[1.5px] border-blue-200 text-blue-700 rounded-xl px-[18px] py-4 mt-6">
                <div className="shrink-0 mt-0.5">
                  <Info size={18} />
                </div>
                <div>
                  <div className="text-sm font-bold mb-0.5">Como funciona</div>
                  <div className="text-sm opacity-85 leading-relaxed">
                    Você pode adicionar múltiplos produtos à família. Se
                    precisar de mais, clique no botão "Adicionar Produto" acima.
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border bg-[#F9FAFB] flex justify-end">
              <Button
                type="submit"
                disabled={salvando}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 disabled:opacity-60"
              >
                {salvando ? "Cadastrando..." : "Cadastrar Família"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateFamilie;

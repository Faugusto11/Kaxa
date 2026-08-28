import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, ArrowLeft, Trash } from "@phosphor-icons/react";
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
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";

const CreateFamilie = () => {
  const navigate = useNavigate();
  const { allProducts } = useProductContext();
  const { adicionarFamilia } = useFamiliesContext();
  const { setDirty } = useUnsavedChanges();

  useEffect(() => {
    return () => setDirty(false);
  }, [setDirty]);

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
      setDirty(false);
      navigate("/familias");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao cadastrar família.");
    } finally {
      setSalvando(false);
    }
  };

  const addProductRow = () => {
    setDirty(true);
    setProdutos([...produtos, { id: Date.now(), produtoId: "" }]);
  };

  const removeProductRow = (id: number) => {
    setDirty(true);
    setProdutos(produtos.filter((p) => p.id !== id));
  };

  const updateProductRow = (id: number, value: string) => {
    setDirty(true);
    setProdutos(
      produtos.map((p) => (p.id === id ? { ...p, produtoId: value } : p)),
    );
  };

  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border";

  return (
    <div className="bg-background min-h-screen">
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
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6" onChangeCapture={() => setDirty(true)}>
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col gap-2 border-b border-border">
              <div className="text-base font-bold text-foreground">
                Informações da Família
              </div>
              <div className="text-sm text-muted-foreground">
                Defina o nome da família para agrupamento.
              </div>
            </div>
            <div className="px-6 py-5">
              <div className="space-y-1.5 max-w-md">
                <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                  Nome da Família <span className="text-destructive">*</span>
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

          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-border">
              <div>
                <div className="text-base font-bold text-foreground">
                  Produtos da Família
                </div>
                <div className="text-sm text-muted-foreground mt-0.5">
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
                  className="flex items-end gap-4 p-4 border border-border rounded-xl bg-muted/50"
                >
                  <div className="flex-1 space-y-1.5">
                    <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                      Selecione o Produto {index + 1}
                    </Label>
                    <Select
                      value={produto.produtoId}
                      onValueChange={(val) => updateProductRow(produto.id, val)}
                    >
                      <SelectTrigger className="w-full bg-card h-10">
                        <SelectValue placeholder="Escolha um produto..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {allProducts
                            .filter(
                              (p) =>
                                !p.id_familia &&
                                produtos.every(
                                  (row) =>
                                    row.produtoId === "" ||
                                    row.id === produto.id ||
                                    String(p.id_produto) !== row.produtoId,
                                ),
                            )
                            .map((p) => (
                            <SelectItem key={p.id_produto} value={String(p.id_produto)}>
                              {p.nome_produto}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => removeProductRow(produto.id)}
                      className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border-destructive/30 h-10 px-3"
                    >
                      <Trash size={18} />
                    </Button>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted flex items-center justify-end gap-3">
              <Button
                type="submit"
                disabled={salvando}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 disabled:opacity-60"
              >
                {salvando ? "Cadastrando..." : "Cadastrar Família"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/familias")}
                disabled={salvando}
              >
                Cancelar
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateFamilie;

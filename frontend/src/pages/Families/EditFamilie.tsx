import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash, Package, Tag, MagnifyingGlass, X } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import type { ProductModel } from "@/model/productModel";

type FamiliaDetalhe = {
  id_familia: number;
  nome_familia: string;
};

const inputBase =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border";

const EditFamilie = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { editarFamilia, deletarFamilia } = useFamiliesContext();
  const { allProducts } = useProductContext();

  const [familia, setFamilia] = useState<FamiliaDetalhe | null>(null);
  const [nomeFamilia, setNomeFamilia] = useState("");
  const [produtos, setProdutos] = useState<ProductModel[]>([]);
  const [produtosFiltrados, setProdutosFiltrados] = useState<ProductModel[]>([]);
  const [buscaProduto, setBuscaProduto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  const [desvincularOpen, setDesvincularOpen] = useState(false);
  const [produtoParaDesvincular, setProdutoParaDesvincular] = useState<number | null>(null);
  const [desvinculando, setDesvinculando] = useState(false);

  const [deleteFamiliaOpen, setDeleteFamiliaOpen] = useState(false);
  const [deletandoFamilia, setDeletandoFamilia] = useState(false);

  const [adicionarOpen, setAdicionarOpen] = useState(false);
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState("");
  const [adicionando, setAdicionando] = useState(false);

  useEffect(() => {
    carregarFamilia();
  }, [id]);

  useEffect(() => {
    setProdutosFiltrados(produtos);
    setBuscaProduto("");
  }, [produtos]);

  async function carregarFamilia() {
    try {
      setCarregando(true);
      const res = await fetch(`/api/familias/${id}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Família não encontrada.");
        navigate("/familias");
        return;
      }
      setFamilia(data.familia);
      setNomeFamilia(data.familia.nome_familia);
      setProdutos(data.produtos ?? []);
    } catch {
      toast.error("Erro ao carregar família.");
      navigate("/familias");
    } finally {
      setCarregando(false);
    }
  }

  function filtrarProdutos(valor: string) {
    const lower = valor.toLowerCase();
    setProdutosFiltrados(
      produtos.filter((p) => p.nome_produto.toLowerCase().includes(lower)),
    );
  }

  async function handleSalvarNome(e: React.FormEvent) {
    e.preventDefault();
    if (!nomeFamilia.trim()) {
      toast.error("Informe o nome da família.");
      return;
    }
    setSalvando(true);
    try {
      await editarFamilia(Number(id), nomeFamilia.trim());
      setFamilia((prev) => (prev ? { ...prev, nome_familia: nomeFamilia.trim() } : prev));
      toast.success("Família atualizada com sucesso!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar família.");
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarDesvincular() {
    if (produtoParaDesvincular === null) return;
    setDesvinculando(true);
    try {
      const res = await fetch(`/api/familias/produto/${produtoParaDesvincular}/desvincular`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProdutos((prev) => prev.filter((p) => p.id_produto !== produtoParaDesvincular));
      toast.success("Produto removido da família.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao desvincular produto.");
    } finally {
      setDesvinculando(false);
      setDesvincularOpen(false);
      setProdutoParaDesvincular(null);
    }
  }

  async function confirmarExcluirFamilia() {
    setDeletandoFamilia(true);
    try {
      await deletarFamilia(Number(id));
      toast.success("Família excluída com sucesso.");
      navigate("/familias");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir família.");
    } finally {
      setDeletandoFamilia(false);
      setDeleteFamiliaOpen(false);
    }
  }

  async function confirmarAdicionar() {
    if (!produtoParaAdicionar) return;
    setAdicionando(true);
    try {
      const res = await fetch(`/api/familias/${id}/vincular-produto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ idProduto: Number(produtoParaAdicionar) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("Produto adicionado à família.");
      setAdicionarOpen(false);
      setProdutoParaAdicionar("");
      await carregarFamilia();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar produto.");
    } finally {
      setAdicionando(false);
    }
  }

  const produtosDisponiveis = allProducts.filter(
    (p) =>
      !p.id_familia || p.id_familia === Number(id)
        ? produtos.every((pf) => pf.id_produto !== p.id_produto)
        : false,
  );

  if (carregando) {
    return (
      <div className="px-4 py-6 md:p-8 flex-1 w-full mx-auto max-w-7xl flex items-center justify-center h-40">
        <div className="h-7 w-7 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen">
      <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <Link to="/familias">
            <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
              <ArrowLeft size={18} />
            </Button>
          </Link>
          <Button
            variant="outline"
            className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
            onClick={() => setDeleteFamiliaOpen(true)}
          >
            <Trash size={16} className="mr-2" />
            Excluir família
          </Button>
        </header>

        <div className="space-y-6">
          {/* Card: informações */}
          <form onSubmit={handleSalvarNome}>
            <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
              <div className="px-6 py-4 flex items-center gap-2.5 border-b border-border">
                <div className="rounded-lg bg-primary/10 p-1.5">
                  <Tag className="size-4 text-primary" />
                </div>
                <div>
                  <div className="text-base font-bold text-foreground">Informações da Família</div>
                  <div className="text-sm text-muted-foreground mt-0.5">Altere o nome da família.</div>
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
              <div className="px-6 py-4 border-t border-border bg-muted flex items-center justify-end gap-3">
                <Button
                  type="submit"
                  disabled={salvando}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 disabled:opacity-60"
                >
                  {salvando ? "Salvando..." : "Salvar Alterações"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={salvando}
                  onClick={() => setNomeFamilia(familia?.nome_familia ?? "")}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          </form>

          {/* Card: produtos */}
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
              <div>
                <div className="text-base font-bold text-foreground">Produtos da Família</div>
                <div className="text-sm text-muted-foreground mt-0.5">
                  {produtos.length} produto{produtos.length !== 1 ? "s" : ""} vinculado{produtos.length !== 1 ? "s" : ""}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="relative hidden sm:block">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <MagnifyingGlass className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <input
                    value={buscaProduto}
                    onChange={(e) => {
                      setBuscaProduto(e.target.value);
                      filtrarProdutos(e.target.value);
                    }}
                    type="text"
                    placeholder="Buscar produto..."
                    className="block w-48 pl-9 pr-8 py-2 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                  />
                  {buscaProduto && (
                    <button
                      onClick={() => {
                        setBuscaProduto("");
                        filtrarProdutos("");
                      }}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <Button
                  className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
                  onClick={() => setAdicionarOpen(true)}
                >
                  <Plus size={18} />
                  Adicionar Produto
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse min-w-[560px] md:min-w-0">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Produto
                    </th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">
                      Quantidade
                    </th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">
                      Custo unit.
                    </th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {produtosFiltrados.map((product) => (
                    <tr key={product.id_produto} className="hover:bg-muted/50 transition-colors">
                      <td className="px-4 md:px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg bg-muted border border-border flex items-center justify-center flex-shrink-0">
                            <Package size={16} className="text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-foreground truncate">
                              {product.nome_produto}
                            </h3>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              SKU: {product.sku_produto}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 md:px-6 py-4 text-center">
                        <span
                          className={`text-[12px] font-semibold px-2 py-0.5 rounded-full ${
                            product.quantidade_produto === 0
                              ? "bg-destructive/10 text-destructive"
                              : "bg-primary/10 text-primary"
                          }`}
                        >
                          {product.quantidade_produto}
                        </span>
                      </td>
                      <td className="px-4 md:px-6 py-4 text-right">
                        <span className="text-sm font-bold text-foreground">
                          {Number(product.custo_produto).toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </span>
                      </td>
                      <td className="px-4 md:px-6 py-4 text-right">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
                          onClick={() => {
                            setProdutoParaDesvincular(product.id_produto);
                            setDesvincularOpen(true);
                          }}
                        >
                          <Trash size={15} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {produtosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted-foreground">
                        {produtos.length === 0
                          ? "Nenhum produto vinculado a esta família."
                          : "Nenhum produto corresponde à busca."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Modal — excluir família */}
        <Dialog open={deleteFamiliaOpen} onOpenChange={setDeleteFamiliaOpen}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold text-foreground">Excluir família</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <p className="text-muted-foreground">
                Tem certeza que deseja excluir <strong>{familia?.nome_familia}</strong>? Os produtos
                vinculados não serão excluídos, apenas desvinculados.
              </p>
            </div>
            <DialogFooter className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setDeleteFamiliaOpen(false)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={deletandoFamilia}
                onClick={confirmarExcluirFamilia}
              >
                {deletandoFamilia ? "Excluindo..." : "Excluir"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal — desvincular produto */}
        <Dialog open={desvincularOpen} onOpenChange={setDesvincularOpen}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold text-foreground">Remover produto</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <p className="text-muted-foreground">
                Deseja remover este produto da família? O produto não será excluído do sistema.
              </p>
            </div>
            <DialogFooter className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setDesvincularOpen(false)}>
                Cancelar
              </Button>
              <Button variant="destructive" disabled={desvinculando} onClick={confirmarDesvincular}>
                {desvinculando ? "Removendo..." : "Remover"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal — adicionar produto */}
        <Dialog open={adicionarOpen} onOpenChange={setAdicionarOpen}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold text-foreground">Adicionar produto</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Selecionar produto
              </Label>
              <div className="mt-1.5">
                <Select value={produtoParaAdicionar} onValueChange={setProdutoParaAdicionar}>
                  <SelectTrigger className="w-full bg-card">
                    <SelectValue placeholder="Escolha um produto..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {produtosDisponiveis.length === 0 ? (
                        <SelectItem value="__none" disabled>
                          Nenhum produto disponível
                        </SelectItem>
                      ) : (
                        produtosDisponiveis.map((p) => (
                          <SelectItem key={p.id_produto} value={String(p.id_produto)}>
                            {p.nome_produto}
                          </SelectItem>
                        ))
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setAdicionarOpen(false)}>
                Cancelar
              </Button>
              <Button
                disabled={!produtoParaAdicionar || adicionando}
                onClick={confirmarAdicionar}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {adicionando ? "Adicionando..." : "Adicionar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default EditFamilie;

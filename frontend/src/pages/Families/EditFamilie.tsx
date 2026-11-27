import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MagnifyingGlass, Plus, PencilIcon, Trash, Package, X, Eye } from "@phosphor-icons/react";
import { Redacted } from "@/Context/DemoModeContext";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableEmptyRow } from "@/components/ui/table-states";
import type { ProductModel } from "@/model/productModel";
import { useProductContext } from "@/Context/ProductContext";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import toast from "react-hot-toast";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

type FamiliaDetalhe = {
  id_familia: number;
  nome_familia: string;
};

const EditFamilie = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const { allProducts } = useProductContext();
  const { deletarFamilia, editarFamilia, vincularProduto, desvincularProduto } = useFamiliesContext();
  const { setDirty } = useUnsavedChanges();

  const [familia, setFamilia] = useState<FamiliaDetalhe | null>(null);
  const [produtos, setProdutos] = useState<ProductModel[]>([]);
  const [produtosFiltrados, setProdutosFiltrados] = useState<ProductModel[]>([]);
  const [carregando, setCarregando] = useState(true);

  // Paginação — famílias podem reunir muitos produtos
  const [paginaAtual, setPaginaAtual] = useState(0);
  const [produtosPorPagina, setProdutosPorPagina] = useState("20");
  const offsetProd = paginaAtual * parseInt(produtosPorPagina);
  const limitProd = offsetProd + parseInt(produtosPorPagina);
  const produtosPaginados = produtosFiltrados.slice(offsetProd, limitProd);

  // Modal — excluir família
  const [deleteFamiliaOpen, setDeleteFamiliaOpen] = useState(false);
  const [deletandoFamilia, setDeletandoFamilia] = useState(false);

  // Modal — desvincular produto
  const [desvincularOpen, setDesvincularOpen] = useState(false);
  const [produtoParaDesvincular, setProdutoParaDesvincular] = useState<number | null>(null);
  const [desvinculando, setDesvinculando] = useState(false);

  // Modal — editar nome da família
  const [editarNomeOpen, setEditarNomeOpen] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [salvandoNome, setSalvandoNome] = useState(false);

  // Modal — adicionar produto
  const [buscaProduto, setBuscaProduto] = useState("");
  const [adicionarOpen, setAdicionarOpen] = useState(false);
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState("");
  const [adicionando, setAdicionando] = useState(false);

  useEffect(() => {
    carregarFamilia();
  }, [id]);

  useEffect(() => {
    setProdutosFiltrados(produtos);
    setPaginaAtual(0);
  }, [produtos]);

  useEffect(() => {
    return () => setDirty(false);
  }, [setDirty]);

  async function carregarFamilia() {
    try {
      setCarregando(true);
      const res = await fetch(`/api/familias/${id}`, { credentials: "include" });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Família não encontrada.");
        navigate("/familias", { replace: true });
        return;
      }

      setFamilia(data.familia);
      setProdutos(data.produtos ?? []);
      setNovoNome(data.familia.nome_familia);
    } catch {
      toast.error("Erro ao carregar família.");
      navigate("/familias", { replace: true });
    } finally {
      setCarregando(false);
    }
  }

  function filtrarProdutos(valor: string) {
    const lower = valor.toLowerCase();
    setProdutosFiltrados(
      produtos.filter(
        (p) =>
          p.nome_produto.toLowerCase().includes(lower) ||
          String(p.sku_produto ?? "").toLowerCase().includes(lower),
      ),
    );
    setPaginaAtual(0);
  }

  async function confirmarExcluirFamilia() {
    setDeletandoFamilia(true);
    try {
      await deletarFamilia(Number(id));
      toast.success("Família excluída com sucesso.");
      navigate("/familias", { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir família.");
    } finally {
      setDeletandoFamilia(false);
      setDeleteFamiliaOpen(false);
    }
  }

  async function confirmarDesvincular() {
    if (produtoParaDesvincular === null) return;
    setDesvinculando(true);
    try {
      await desvincularProduto(produtoParaDesvincular);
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

  async function salvarNome(e: React.FormEvent) {
    e.preventDefault();
    if (!novoNome.trim() || !id) return;
    setSalvandoNome(true);
    try {
      await editarFamilia(Number(id), novoNome);
      setFamilia((prev) => (prev ? { ...prev, nome_familia: novoNome } : prev));
      toast.success("Nome atualizado.");
      setDirty(false);
      setEditarNomeOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar nome.");
    } finally {
      setSalvandoNome(false);
    }
  }

  async function confirmarAdicionar() {
    if (!produtoParaAdicionar || !id) return;
    setAdicionando(true);
    try {
      await vincularProduto(Number(id), Number(produtoParaAdicionar));
      toast.success("Produto adicionado à família.");
      setDirty(false);
      setAdicionarOpen(false);
      setProdutoParaAdicionar("");
      await carregarFamilia();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar produto.");
    } finally {
      setAdicionando(false);
    }
  }

  // Produtos sem família OU já nesta família, excluindo os que já estão vinculados
  const produtosDisponiveis = allProducts.filter(
    (p) =>
      (!p.id_familia || p.id_familia === Number(id)) &&
      produtos.every((pf) => pf.id_produto !== p.id_produto),
  );

  if (carregando) {
    return (
      <div className={CLASSE_PAGINA}>
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          Carregando família...
        </div>
      </div>
    );
  }

  return (
    <div className={CLASSE_PAGINA}>
      <header className="mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <BotaoVoltar rotaReserva="/familias" />
          <div>
            <p className="text-lg font-semibold text-foreground">{familia?.nome_familia}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {produtos.length} produto{produtos.length !== 1 ? "s" : ""} vinculado{produtos.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant="outline"
            className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30"
            onClick={() => setEditarNomeOpen(true)}
          >
            <PencilIcon size={16} className="mr-2" />
            Renomear
          </Button>
          <Button
            variant="outline"
            className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
            onClick={() => setDeleteFamiliaOpen(true)}
          >
            <Trash size={16} className="mr-2" />
            Excluir família
          </Button>
        </div>
      </header>

      {/* Barra de busca e adicionar */}
      <div className="bg-card rounded-xl shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-end">
          <div className="relative w-full lg:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlass className="h-4 w-4 text-muted-foreground" />
            </div>
            <input
              value={buscaProduto}
              onChange={(e) => { setBuscaProduto(e.target.value); filtrarProdutos(e.target.value); }}
              type="text"
              placeholder="Buscar produto nesta família por nome ou SKU..."
              className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
            {buscaProduto && (
              <button
                onClick={() => { setBuscaProduto(""); filtrarProdutos(""); }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <Button
            className="w-full lg:w-auto py-5"
            onClick={() => setAdicionarOpen(true)}
          >
            <Plus size={18} className="mr-2" />
            Adicionar Produto
          </Button>
        </div>
      </div>

      {/* Tabela de produtos */}
      <div className="bg-card rounded-xl shadow-sm border border-border w-full overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-border bg-muted/40">
          <h2 className="text-sm font-bold text-foreground">Produtos da família</h2>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Produto</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">Quantidade</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right hidden sm:table-cell">Custo unit.</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {produtosPaginados.length === 0 && (
                <TableEmptyRow
                  colSpan={4}
                  icone={Package}
                  titulo={produtos.length === 0 ? "Nenhum produto vinculado a esta família" : "Nenhum resultado para a busca"}
                />
              )}
              {produtosPaginados.map((product) => (
                <tr key={product.id_produto} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 md:px-6 py-4">
                    <Link to={`/produtos/view/${product.id_produto}`} className="flex items-center gap-3 group w-fit">
                      <div className="h-9 w-9 rounded-lg bg-muted border border-border hidden sm:flex items-center justify-center flex-shrink-0">
                        <Package size={16} className="text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground line-clamp-2 group-hover:text-primary group-hover:underline transition-colors">
                          {product.nome_produto}
                        </h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5">SKU: <Redacted>{product.sku_produto}</Redacted></p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center">
                    <span className={`text-[12px] font-semibold px-2 py-0.5 rounded-full ${
                      product.quantidade_produto === 0
                        ? "bg-destructive/10 text-destructive"
                        : "bg-primary-soft text-primary-soft-foreground"
                    }`}>
                      {product.quantidade_produto}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right hidden sm:table-cell">
                    <span className="text-sm font-bold text-foreground">
                      {Number(product.custo_produto).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Link to={`/produtos/view/${product.id_produto}`}>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30"
                        >
                          <Eye size={15} />
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
                        onClick={() => {
                          setProdutoParaDesvincular(product.id_produto);
                          setDesvincularOpen(true);
                        }}
                      >
                        <Trash size={15} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {produtosFiltrados.length > parseInt(produtosPorPagina) && (
          <div className="px-4 md:px-6 py-4 border-t border-border flex items-center text-sm bg-sidebar">
            <div className="flex items-center justify-between gap-4 w-full">
              <Field orientation="horizontal" className="w-fit">
                <FieldLabel htmlFor="select-fam-prod-per-page">Por página</FieldLabel>
                <select
                  id="select-fam-prod-per-page"
                  value={produtosPorPagina}
                  onChange={(e) => { setProdutosPorPagina(e.target.value); setPaginaAtual(0); }}
                  className="h-8 px-2 text-sm border border-border rounded-lg bg-background"
                >
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </Field>
              <Pagination className="mx-0 w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious text="Anterior"
                      className={`${offsetProd === 0 && "cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                      onClick={() => { if (paginaAtual > 0) setPaginaAtual((p) => p - 1); }}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext text="Próximo"
                      className={`${limitProd >= produtosFiltrados.length && "cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                      onClick={() => { if (limitProd < produtosFiltrados.length) setPaginaAtual((p) => p + 1); }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </div>
        )}
      </div>

      {/* Modal — excluir família */}
      <Dialog open={deleteFamiliaOpen} onOpenChange={setDeleteFamiliaOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Trash size={16} className="text-destructive" />
              Excluir família
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              Você está prestes a excluir{" "}
              <span className="font-semibold text-foreground">{familia?.nome_familia}</span>.
            </p>
            <p className="text-sm text-muted-foreground bg-muted rounded-xl px-4 py-3">
              Os produtos da família não são excluídos, só desvinculados.
            </p>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" disabled={deletandoFamilia} onClick={confirmarExcluirFamilia}>
              {deletandoFamilia ? "Excluindo..." : "Excluir família"}
            </Button>
            <Button variant="outline" onClick={() => setDeleteFamiliaOpen(false)}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal — desvincular produto */}
      <Dialog open={desvincularOpen} onOpenChange={setDesvincularOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <X size={16} className="text-destructive" />
              Remover produto
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 text-sm text-muted-foreground">
            O produto sai da família, mas continua cadastrado.
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" disabled={desvinculando} onClick={confirmarDesvincular}>
              {desvinculando ? "Removendo..." : "Remover"}
            </Button>
            <Button variant="outline" onClick={() => setDesvincularOpen(false)}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal — renomear família */}
      <Dialog open={editarNomeOpen} onOpenChange={setEditarNomeOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <PencilIcon size={16} className="text-primary" />
              Renomear família
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={salvarNome}>
            <div className="px-6 py-5 space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                Novo nome
              </Label>
              <input
                className="w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border"
                value={novoNome}
                onChange={(e) => { setNovoNome(e.target.value); setDirty(true); }}
                required
              />
            </div>
            <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
              <Button type="submit" disabled={salvandoNome}>
                {salvandoNome ? "Salvando..." : "Salvar"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setNovoNome(familia?.nome_familia ?? "");
                  setDirty(false);
                  setEditarNomeOpen(false);
                }}
              >
                Cancelar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal — adicionar produto */}
      <Dialog open={adicionarOpen} onOpenChange={setAdicionarOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Plus size={16} className="text-primary" />
              Adicionar produto
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 space-y-1.5">
            <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
              Selecionar produto
            </Label>
            <Select
              value={produtoParaAdicionar}
              onValueChange={(v) => { setProdutoParaAdicionar(v); setDirty(true); }}
            >
              <SelectTrigger className="w-full bg-card">
                <SelectValue placeholder="Escolha um produto..." />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {produtosDisponiveis.length === 0 ? (
                    <SelectItem value="__none" disabled>Nenhum produto disponível</SelectItem>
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
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button disabled={!produtoParaAdicionar || adicionando} onClick={confirmarAdicionar}>
              {adicionando ? "Adicionando..." : "Adicionar"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setProdutoParaAdicionar("");
                setDirty(false);
                setAdicionarOpen(false);
              }}
            >
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EditFamilie;

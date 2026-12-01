// shadcn imports
import { Button } from "@/components/ui/button";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { PencilIcon, Trash, FileArrowUp, X, Eye, Warning } from "@phosphor-icons/react";
import { Redacted } from "@/Context/DemoModeContext";
import toast from "react-hot-toast";

import { useEffect, useMemo, useState } from "react";
import { CabecalhoOrdenavel } from "@/components/ui/cabecalho-ordenavel";
import { ordenarLista, type Ordenacao } from "@/lib/ordenacao";
import { Link } from "react-router-dom";
import { useProductContext } from "../../Context/ProductContext";
import type { ProductModel } from "../../model/productModel";
import { Plus, MagnifyingGlass, Package } from "@phosphor-icons/react";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { CLASSE_PAGINA } from "@/lib/layout";
import { useParametroUrl, useParametroUrlNumero } from "@/lib/useParametroUrl";

type DependentesExclusao = {
  familia: { id_familia: number; nome_familia: string } | null;
  anuncios_individuais: { id_anuncio: number; titulo_anuncio: string; status_anuncio: string }[];
  variacoes_anuncio: { id_anuncio: number; titulo_anuncio: string; status_anuncio: string }[];
  historico: { vendas: boolean; entradas: boolean };
};

const STATUS_BLOQUEIO = ["rascunho", "ativo", "pausado", "em_analise"];

const Products = () => {
  const { allProducts, carregandoProdutos, erroProdutos, deletarProduto, buscaTodosProdutos } = useProductContext();
  const { allCategories } = useCategorieContext();

  // Busca, categoria e página na URL (#64): voltar de um produto devolve a lista como estava.
  const [currentPage, setCurrentPage] = useParametroUrlNumero("pagina");
  const [ordem, setOrdem] = useState<Ordenacao>(null);
  const [produtosPorPagina, setProdutosPorPagina] = useState("20");
  const [busca, setBusca] = useParametroUrl("busca");
  const [categoriaFiltro, setCategoriaFiltro] = useParametroUrl("categoria", "todos");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [produtoParaExcluir, setProdutoParaExcluir] = useState<{ id: number; nome: string } | null>(null);
  const [dependentes, setDependentes] = useState<DependentesExclusao | null>(null);
  const [carregandoDeps, setCarregandoDeps] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  async function abrirModalExclusao(product: { id_produto: number; nome_produto: string }) {
    setProdutoParaExcluir({ id: product.id_produto, nome: product.nome_produto });
    setDependentes(null);
    setDeleteOpen(true);
    setCarregandoDeps(true);
    try {
      const res = await fetch(`/api/produtos/${product.id_produto}/dependentes`, { credentials: "include" });
      const data = await res.json();
      if (res.ok) setDependentes(data);
      else toast.error(data.error || "Erro ao verificar dependências.");
    } catch {
      toast.error("Erro ao verificar dependências.");
      setDeleteOpen(false);
    } finally {
      setCarregandoDeps(false);
    }
  }

  async function confirmarExclusao() {
    if (!produtoParaExcluir) return;
    setExcluindo(true);
    try {
      await deletarProduto(produtoParaExcluir.id);
      toast.success("Produto excluído com sucesso.");
      setDeleteOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir produto.");
    } finally {
      setExcluindo(false);
    }
  }

  const anunciosBloqueantes = dependentes?.anuncios_individuais.filter(
    (a) => STATUS_BLOQUEIO.includes(a.status_anuncio),
  ) ?? [];
  const historico = dependentes?.historico;
  const bloqueado = anunciosBloqueantes.length > 0 || !!historico?.vendas;


  // Os dois filtros juntos: antes cada um refazia a lista a partir de todos os produtos e
  // desfazia o outro.
  const produtosPesquisados = useMemo<ProductModel[]>(() => {
    const termo = busca.toLocaleLowerCase();
    const filtrados = allProducts.filter(
      (p) =>
        (!termo || p.nome_produto.toLocaleLowerCase().includes(termo)) &&
        (categoriaFiltro === "todos" || p.id_categoria === parseInt(categoriaFiltro)),
    );
    return ordenarLista(filtrados, ordem, (p, coluna) => {
      if (coluna === "sku") return p.sku_produto;
      if (coluna === "categoria") return allCategories.find((c) => c.id_categoria === p.id_categoria)?.nome_categoria;
      if (coluna === "custo") return p.custo_produto;
      if (coluna === "quantidade") return p.quantidade_produto;
      return p.nome_produto;
    });
  }, [allProducts, allCategories, busca, categoriaFiltro, ordem]);

  const ordenar = (nova: Ordenacao) => {
    setOrdem(nova);
    setCurrentPage(0);
  };

  // A página da URL pode não existir mais (lista encolheu, link antigo): limita no render.
  const porPagina = parseInt(produtosPorPagina);
  const ultimaPagina = Math.max(0, Math.ceil(produtosPesquisados.length / porPagina) - 1);
  const paginaVisivel = carregandoProdutos ? currentPage : Math.min(currentPage, ultimaPagina);
  const offset = paginaVisivel * porPagina;
  const limit = offset + porPagina;

  useEffect(() => {
    buscaTodosProdutos();
  }, [])

  function handleSearchProduct(value: string) {
    setBusca(value);
    setCurrentPage(0);
  }

  function handleSearchProductByCategory(value: string) {
    setCategoriaFiltro(value);
    setCurrentPage(0);
  }

  return (
    <div className={CLASSE_PAGINA}>
<div className="bg-card rounded-xl shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-y-4 gap-x-4 justify-between items-center">
          <div className="relative w-full md:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              value={busca}
              onChange={(e) => handleSearchProduct(e.target.value)}
              type="text"
              placeholder="Buscar produto..."
              className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
            {busca && (
              <button
                onClick={() => handleSearchProduct("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="flex flex-col md:flex-row w-full md:w-auto gap-y-4 gap-x-3 items-stretch md:items-center">
            <div className="flex items-center gap-1.5">
              <Select
                value={categoriaFiltro}
                onValueChange={handleSearchProductByCategory}
              >
                <SelectTrigger className="w-full bg-background border-border">
                  <SelectValue placeholder="Todas as categorias" />
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    <SelectLabel>Categorias</SelectLabel>
                    <SelectItem value="todos">Todas as categorias</SelectItem>
                    {...allCategories.map((c) => (
                      <SelectItem key={c.id_categoria} value={String(c.id_categoria)}>
                        {c.nome_categoria}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {categoriaFiltro !== "todos" && (
                <button
                  onClick={() => handleSearchProductByCategory("todos")}
                  className="shrink-0 h-9 w-9 flex items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title="Remover filtro de categoria"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <Link to={"/produtos/criar/xml"}>
              <Button variant="outline" className="py-5 w-full md:w-auto">
                <FileArrowUp size={18} />
                Importar NF-e
              </Button>
            </Link>
            <Link to={"/produtos/criar/manual"}>
              <Button className="py-5 w-full md:w-auto">
                <Plus size={18} />
                Novo Produto
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border w-full overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <CabecalhoOrdenavel rotulo="Produto" coluna="nome" ordem={ordem} onOrdenar={ordenar} />
                <CabecalhoOrdenavel rotulo="SKU" coluna="sku" ordem={ordem} onOrdenar={ordenar} className="hidden lg:table-cell" />
                <CabecalhoOrdenavel rotulo="Categoria" coluna="categoria" ordem={ordem} onOrdenar={ordenar} className="hidden xl:table-cell" />
                <CabecalhoOrdenavel rotulo="Custo" coluna="custo" tipo="numero" ordem={ordem} onOrdenar={ordenar} alinhar="end" className="hidden sm:table-cell" />
                <CabecalhoOrdenavel rotulo="Qtd." coluna="quantidade" tipo="numero" ordem={ordem} onOrdenar={ordenar} alinhar="center" className="hidden sm:table-cell" />
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carregandoProdutos && (
                <TableLoadingRow colSpan={6} texto="Carregando produtos..." />
              )}
              {!carregandoProdutos && erroProdutos && (
                <TableEmptyRow
                  colSpan={6}
                  icone={Package}
                  titulo="Não foi possível carregar os produtos"
                  acao={<Button variant="outline" size="sm" onClick={buscaTodosProdutos}>Tentar de novo</Button>}
                />
              )}
              {!carregandoProdutos && !erroProdutos && produtosPesquisados.length === 0 && (
                <TableEmptyRow
                  colSpan={6}
                  icone={Package}
                  titulo={allProducts.length === 0 ? "Nenhum produto cadastrado" : "Nenhum resultado para os filtros aplicados"}
                  dica={allProducts.length === 0 ? "Cadastre manualmente ou importe uma NF-e para começar." : undefined}
                />
              )}
              {!carregandoProdutos && produtosPesquisados?.slice(offset, limit).map((product) => (
                <tr key={product.id_produto} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[13px] md:text-sm font-semibold text-foreground line-clamp-2 sm:truncate sm:max-w-[200px]">
                          {product.nome_produto}
                        </h3>
                        <p className="sm:hidden text-[12px] text-muted-foreground mt-0.5">
                          <b className="font-semibold text-foreground">{product.custo_produto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b>
                          {" · "}
                          <span className={product.quantidade_produto === 0 ? "text-destructive" : undefined}>{product.quantidade_produto} un.</span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 hidden lg:table-cell">
                    <span className="font-mono text-[12px] text-muted-foreground">
                      <Redacted>{product.sku_produto}</Redacted>
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 hidden xl:table-cell">
                    <span className="text-[12px] text-muted-foreground">
                      {allCategories.find((c) => c.id_categoria === product.id_categoria)?.nome_categoria}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right hidden sm:table-cell">
                    <span className="text-[13px] md:text-sm font-bold text-foreground">
                      {product.custo_produto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center hidden sm:table-cell">
                    <span className={`text-sm font-medium ${product.quantidade_produto === 0 ? "text-destructive" : "text-muted-foreground"}`}>
                      {product.quantidade_produto} un.
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Link to={`/produtos/view/${product.id_produto}`}>
                        <Button variant="outline" size="icon-sm" className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30">
                          <Eye size={15} />
                        </Button>
                      </Link>
                      <Link to={`/produtos/editar/${product.id_produto}`}>
                        <Button variant="outline" size="icon-sm" className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30">
                          <PencilIcon size={15} />
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
                        onClick={() => abrirModalExclusao(product)}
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
        {produtosPesquisados.length > parseInt(produtosPorPagina) && (
        <div className="px-4 md:px-6 py-4 border-t border-border flex items-center text-sm bg-sidebar">
          <div className="flex items-center justify-between gap-4 w-full">
            <Field orientation="horizontal" className="w-fit">
              <FieldLabel htmlFor="select-rows-per-page">
                Produtos por página
              </FieldLabel>
              <Select
                value={produtosPorPagina}
                onValueChange={(value) => {
                  setProdutosPorPagina(value);
                  setCurrentPage(0);
                }}
              >
                <SelectTrigger className="w-20" id="select-rows-per-page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Pagination className="mx-0 w-auto">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious text="Anterior"
                    className={`${offset === 0 && "hover:none cursor-not-allowed pointer-events-none border-none opacity-50"} border border-ring cursor-pointer`}
                    onClick={() => {
                      if (paginaVisivel > 0) {
                        setCurrentPage(paginaVisivel - 1);
                      }
                    }}
                  />
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext text="Próximo"
                    className={`${limit >= produtosPesquisados.length &&
                      "hover:none cursor-not-allowed pointer-events-none border-none opacity-50"
                      } border border-ring cursor-pointer`}
                    onClick={() => {
                      if (limit < (produtosPesquisados.length ?? 0)) {
                        setCurrentPage(paginaVisivel + 1);
                      }
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
        )}
      </div>

      <Dialog open={deleteOpen} onOpenChange={(v) => { if (!excluindo) setDeleteOpen(v); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Trash size={16} className="text-destructive" />
              Excluir produto
            </DialogTitle>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4">
            {carregandoDeps ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Você está prestes a excluir{" "}
                  <span className="font-semibold text-foreground">{produtoParaExcluir?.nome}</span>.
                </p>

                {anunciosBloqueantes.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3">
                      <Warning size={16} className="text-destructive flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-destructive font-medium">
                        Este produto possui {anunciosBloqueantes.length} anúncio{anunciosBloqueantes.length !== 1 ? "s" : ""} individual{anunciosBloqueantes.length !== 1 ? "is" : ""} ativo{anunciosBloqueantes.length !== 1 ? "s" : ""}. Encerre-{anunciosBloqueantes.length !== 1 ? "os" : "o"} antes de excluir.
                      </p>
                    </div>
                    <div className="border border-border rounded-xl overflow-hidden">
                      <div className="divide-y divide-border">
                        {anunciosBloqueantes.map((a) => (
                          <div key={a.id_anuncio} className="px-4 py-2.5 flex items-center justify-between gap-2">
                            <span className="text-sm text-foreground truncate">{a.titulo_anuncio}</span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-warning text-warning-foreground flex-shrink-0">
                              {a.status_anuncio}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {historico?.vendas && (
                  <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl px-4 py-3">
                    <Warning size={16} className="text-destructive flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-destructive font-medium">
                      Produto com vendas registradas não pode ser excluído.
                    </p>
                  </div>
                )}

                {!bloqueado && (
                  <>
                    {dependentes?.familia && (
                      <div className="flex items-start gap-2 bg-warning border border-warning-foreground/25 rounded-xl px-4 py-3">
                        <Warning size={16} className="text-warning-foreground flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-warning-foreground">
                          Produto será desvinculado da família{" "}
                          <span className="font-semibold">{dependentes.familia.nome_familia}</span>.
                        </p>
                      </div>
                    )}

                    {(dependentes?.variacoes_anuncio.length ?? 0) > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-start gap-2 bg-warning border border-warning-foreground/25 rounded-xl px-4 py-3">
                          <Warning size={16} className="text-warning-foreground flex-shrink-0 mt-0.5" />
                          <p className="text-sm text-warning-foreground">
                            Produto será removido como variação de {dependentes!.variacoes_anuncio.length} anúncio{dependentes!.variacoes_anuncio.length !== 1 ? "s" : ""} de família.
                          </p>
                        </div>
                        <div className="border border-border rounded-xl overflow-hidden">
                          <div className="divide-y divide-border">
                            {dependentes!.variacoes_anuncio.map((a) => (
                              <div key={a.id_anuncio} className="px-4 py-2.5 flex items-center justify-between gap-2">
                                <span className="text-sm text-foreground truncate">{a.titulo_anuncio}</span>
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground flex-shrink-0">
                                  {a.status_anuncio}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {historico?.entradas && (
                      <div className="flex items-start gap-2 bg-warning border border-warning-foreground/25 rounded-xl px-4 py-3">
                        <Warning size={16} className="text-warning-foreground flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-warning-foreground">
                          As entradas de estoque do produto também serão apagadas.
                        </p>
                      </div>
                    )}

                    {!dependentes?.familia && !historico?.entradas && (dependentes?.variacoes_anuncio.length ?? 0) === 0 && (
                      <p className="text-sm text-muted-foreground bg-muted rounded-xl px-4 py-3">
                        Nenhuma dependência encontrada. A exclusão é segura.
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            {!bloqueado && !carregandoDeps && (
              <Button
                variant="destructive"
                disabled={excluindo}
                onClick={confirmarExclusao}
              >
                {excluindo ? "Excluindo..." : "Excluir produto"}
              </Button>
            )}
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={excluindo}>
              {bloqueado ? "Fechar" : "Cancelar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Products;

import { useState, useMemo } from "react";
import { Plus, MagnifyingGlass, Tag, PencilIcon, Trash, Warning, Package, ListBullets, X, CloudArrowDown } from "@phosphor-icons/react";
import { Link, useNavigate } from "react-router-dom";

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import { useCategorieContext } from "@/Context/CategoriesContext";
import type { AtributoModel, CategoriaModel, DependentesModel } from "@/model/categoriaModel";
import toast from "react-hot-toast";
import { Redacted } from "@/Context/DemoModeContext";
import { CLASSE_PAGINA } from "@/lib/layout";
import { useParametroUrl, useParametroUrlNumero } from "@/lib/useParametroUrl";

const Categories = () => {
  const navigate = useNavigate();
  const { allCategories, carregando, deletarCategoria, buscarDependentes } = useCategorieContext();

  // Busca e página na URL (#64): voltar da edição devolve a lista como estava.
  const [busca, setBusca] = useParametroUrl("busca");
  const [paginaUrl, setPaginaAtual] = useParametroUrlNumero("pagina");
  const [categoriasPorPagina, setCategoriasPorPagina] = useState("20");
  const categoriasPesquisadas = useMemo(() => {
    const lower = busca.toLocaleLowerCase();
    return busca === "" ? allCategories : allCategories.filter((c) => c.nome_categoria.toLocaleLowerCase().includes(lower));
  }, [allCategories, busca]);

  // A página da URL pode não existir mais (lista encolheu, link antigo): limita no render.
  const ultimaPagina = Math.max(0, Math.ceil(categoriasPesquisadas.length / parseInt(categoriasPorPagina)) - 1);
  const paginaAtual = carregando ? paginaUrl : Math.min(paginaUrl, ultimaPagina);
  const offsetCat = paginaAtual * parseInt(categoriasPorPagina);
  const limitCat = offsetCat + parseInt(categoriasPorPagina);
  const categoriasPaginadas = categoriasPesquisadas.slice(offsetCat, limitCat);

  // delete modal state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [categoriaPendente, setCategoriaPendente] = useState<CategoriaModel | null>(null);
  const [dependentes, setDependentes] = useState<DependentesModel | null>(null);
  const [carregandoDeps, setCarregandoDeps] = useState(false);
  const [categoriaDestino, setCategoriaDestino] = useState("");
  const [deletando, setDeletando] = useState(false);
  const [modoMigracao, setModoMigracao] = useState<"bulk" | "individual">("bulk");
  const [migracaoIndividual, setMigracaoIndividual] = useState<Record<number, string>>({});
  // atributos por categoria destino e valores preenchidos por produto
  const [atributosPorCategoria, setAtributosPorCategoria] = useState<Record<number, AtributoModel[]>>({});
  const [atributosValores, setAtributosValores] = useState<Record<number, Record<number, string>>>({});

  async function fetchAtributosCategoria(catId: number) {
    if (atributosPorCategoria[catId] !== undefined) return;
    try {
      const res = await fetch(`/api/categorias/${catId}`, { credentials: "include" });
      const data = await res.json();
      if (res.ok) setAtributosPorCategoria((prev) => ({ ...prev, [catId]: data.atributos ?? [] }));
    } catch { /* silencioso */ }
  }

  function setAtributoValor(prodId: number, atributoId: number, valor: string) {
    setAtributosValores((prev) => ({
      ...prev,
      [prodId]: { ...(prev[prodId] ?? {}), [atributoId]: valor },
    }));
  }

  // atributos dialog state
  const [atributosOpen, setAtributosOpen] = useState(false);
  const [atributosCategoriaAtual, setAtributosCategoriaAtual] = useState<CategoriaModel | null>(null);
  const [atributosLista, setAtributosLista] = useState<AtributoModel[]>([]);
  const [carregandoAtributos, setCarregandoAtributos] = useState(false);
  const [importandoAtributosML, setImportandoAtributosML] = useState(false);

  async function carregarAtributos(idCategoria: number) {
    const res = await fetch(`/api/categorias/${idCategoria}`, { credentials: "include" });
    const data = await res.json();
    if (res.ok) {
      setAtributosLista(data.atributos ?? []);
      setAtributosPorCategoria((prev) => ({ ...prev, [idCategoria]: data.atributos ?? [] }));
    } else {
      toast.error(data.error || "Erro ao carregar atributos.");
    }
  }

  async function abrirAtributos(categoria: CategoriaModel) {
    setAtributosCategoriaAtual(categoria);
    setAtributosLista([]);
    setAtributosOpen(true);
    setCarregandoAtributos(true);
    try {
      await carregarAtributos(categoria.id_categoria);
    } catch {
      toast.error("Erro ao carregar atributos.");
    } finally {
      setCarregandoAtributos(false);
    }
  }

  async function importarAtributosML() {
    if (!atributosCategoriaAtual) return;
    setImportandoAtributosML(true);
    try {
      const res = await fetch(`/api/categorias/${atributosCategoriaAtual.id_categoria}/importar-atributos-ml`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao importar atributos do Mercado Livre.");
      toast.success(data.message || "Atributos importados do Mercado Livre.");
      await carregarAtributos(atributosCategoriaAtual.id_categoria);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao importar atributos do Mercado Livre.");
    } finally {
      setImportandoAtributosML(false);
    }
  }

  function handleSearchCategorie(value: string) {
    setBusca(value);
    setPaginaAtual(0);
  }

  async function abrirDeleteModal(categoria: CategoriaModel) {
    setCategoriaPendente(categoria);
    setDependentes(null);
    setCategoriaDestino("");
    setModoMigracao("bulk");
    setMigracaoIndividual({});
    setAtributosPorCategoria({});
    setAtributosValores({});
    setDeleteOpen(true);
    setCarregandoDeps(true);
    try {
      const deps = await buscarDependentes(categoria.id_categoria);
      setDependentes(deps);
    } catch {
      toast.error("Erro ao carregar dependentes.");
      setDeleteOpen(false);
    } finally {
      setCarregandoDeps(false);
    }
  }

  async function confirmarDelete() {
    if (!categoriaPendente) return;

    const temProdutos = (dependentes?.produtos.length ?? 0) > 0;
    if (temProdutos) {
      if (modoMigracao === "bulk" && !categoriaDestino) {
        toast.error("Selecione a categoria de destino para os produtos.");
        return;
      }
      if (modoMigracao === "individual") {
        const faltando = dependentes!.produtos.some((p) => !migracaoIndividual[p.id_produto]);
        if (faltando) {
          toast.error("Selecione a categoria de destino para todos os produtos.");
          return;
        }
      }
    }

    setDeletando(true);
    try {
      if (!temProdutos) {
        await deletarCategoria(categoriaPendente.id_categoria);
      } else {
        const migracoes = dependentes!.produtos.map((p) => {
          const catId = modoMigracao === "bulk" ? Number(categoriaDestino) : Number(migracaoIndividual[p.id_produto]);
          const atrs = atributosPorCategoria[catId] ?? [];
          return {
            id_produto: p.id_produto,
            id_categoria_destino: catId,
            atributos: atrs
              .map((a) => ({ id_atributo: a.id_atributo, valor: atributosValores[p.id_produto]?.[a.id_atributo] ?? "" }))
              .filter((a) => a.valor.trim() !== ""),
          };
        });
        await deletarCategoria(categoriaPendente.id_categoria, undefined, migracoes);
      }
      toast.success("Categoria excluída com sucesso.");
      setDeleteOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir categoria.");
    } finally {
      setDeletando(false);
    }
  }

  const categoriasDestino = allCategories.filter(
    (c) => c.id_categoria !== categoriaPendente?.id_categoria,
  );

  return (
    <div className={CLASSE_PAGINA}>

      <div className="bg-card rounded-xl shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-end">
          <div className="relative w-full lg:max-w-2xl">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
              </div>
              <input
                value={busca}
                onChange={(e) => handleSearchCategorie(e.target.value)}
                type="text"
                placeholder="Buscar por nome..."
                className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              />
              {busca && (
                <button
                  onClick={() => handleSearchCategorie("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="flex w-full lg:w-auto gap-3 items-center">
            <Link to="/categorias/criar" className="flex-1 lg:flex-none">
              <Button className="w-full py-5">
                <Plus size={18} className="mr-2" />
                Nova Categoria
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border w-full overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[620px] md:min-w-0">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Categoria</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">Atributos</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carregando && <TableLoadingRow colSpan={3} texto="Carregando categorias..." />}
              {!carregando && categoriasPesquisadas.length === 0 && (
                <TableEmptyRow
                  colSpan={3}
                  icone={ListBullets}
                  titulo={allCategories.length === 0 ? "Nenhuma categoria cadastrada" : "Nenhum resultado para os filtros aplicados"}
                  dica={allCategories.length === 0 ? "As categorias definem os atributos exigidos pelo Mercado Livre." : undefined}
                />
              )}
              {!carregando && categoriasPaginadas.map((category) => (
                <tr key={category.id_categoria} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 flex-shrink-0">
                        <Tag size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground">{category.nome_categoria}</h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {category.caminho_categoria_ml ? (
                            <span className="block truncate" title={category.caminho_categoria_ml}>
                              {category.caminho_categoria_ml}
                            </span>
                          ) : category.codigo_categoria_ml ? (
                            `ML: ${category.codigo_categoria_ml}`
                          ) : (
                            "Sem vínculo ML"
                          )}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center">
                    {(category.total_atributos ?? 0) > 0 ? (
                      <button
                        onClick={() => abrirAtributos(category)}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-foreground bg-muted hover:bg-muted/70 border border-border px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        <ListBullets size={13} className="text-muted-foreground" />
                        {category.total_atributos}
                      </button>
                    ) : (
                      <span className="text-[12px] font-medium text-muted-foreground">0</span>
                    )}
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30"
                        onClick={() => navigate(`/categorias/editar/${category.id_categoria}`)}
                      >
                        <PencilIcon size={15} />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
                        onClick={() => abrirDeleteModal(category)}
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
        {categoriasPesquisadas.length > parseInt(categoriasPorPagina) && (
          <div className="px-4 md:px-6 py-4 border-t border-border flex items-center text-sm bg-sidebar">
            <div className="flex items-center justify-between gap-4 w-full">
              <Field orientation="horizontal" className="w-fit">
                <FieldLabel htmlFor="select-cat-per-page">Por página</FieldLabel>
                <select
                  id="select-cat-per-page"
                  value={categoriasPorPagina}
                  onChange={(e) => { setCategoriasPorPagina(e.target.value); setPaginaAtual(0); }}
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
                      className={`${offsetCat === 0 && "cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                      onClick={() => { if (paginaAtual > 0) setPaginaAtual(paginaAtual - 1); }}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext text="Próximo"
                      className={`${limitCat >= categoriasPesquisadas.length && "cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                      onClick={() => { if (limitCat < categoriasPesquisadas.length) setPaginaAtual(paginaAtual + 1); }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </div>
        )}
      </div>

      {/* Modal de atributos da categoria */}
      <Dialog open={atributosOpen} onOpenChange={setAtributosOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <ListBullets size={18} className="text-primary" />
              Atributos — {atributosCategoriaAtual?.nome_categoria}
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 max-h-[60vh] overflow-y-auto">
            {!carregandoAtributos && (
              atributosCategoriaAtual?.codigo_categoria_ml ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="mb-3 w-full"
                  disabled={importandoAtributosML}
                  onClick={importarAtributosML}
                >
                  <CloudArrowDown size={16} />
                  {importandoAtributosML ? "Importando do Mercado Livre..." : "Importar atributos do Mercado Livre"}
                </Button>
              ) : (
                <p className="text-[12px] text-muted-foreground mb-3">
                  Categoria sem vínculo com uma categoria do Mercado Livre — não é possível importar atributos.
                </p>
              )
            )}
            {carregandoAtributos ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : atributosLista.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum atributo cadastrado.</p>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden">
                <div className="divide-y divide-border">
                  {atributosLista.map((a) => (
                    <div key={a.id_atributo} className="px-4 py-2.5 flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{a.nome_atributo}</span>
                      {a.nome_unidade && (
                        <span className="text-[11px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{a.nome_unidade}</span>
                      )}
                      {a.codigo_atributo_ml ? (
                        <span className="text-[11px] text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-medium">
                          ML: {a.codigo_atributo_ml}
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-medium">
                          Sem vínculo ML
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground font-mono ml-auto">#{a.id_atributo}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted">
            <Button variant="ghost" onClick={() => setAtributosOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de exclusão com dependentes */}
      <Dialog open={deleteOpen} onOpenChange={(v) => { if (!deletando) setDeleteOpen(v); }}>
        <DialogContent tamanho="medio" className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Trash size={18} className="text-destructive" />
              Excluir categoria
            </DialogTitle>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4 max-h-[60vh] overflow-y-auto">
            {carregandoDeps ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Você está prestes a excluir{" "}
                  <span className="font-semibold text-foreground">{categoriaPendente?.nome_categoria}</span>.
                </p>

                {/* Produtos vinculados */}
                {(dependentes?.produtos.length ?? 0) > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 bg-warning border border-warning-foreground/25 rounded-xl px-4 py-3">
                      <Warning size={16} className="text-warning-foreground flex-shrink-0" />
                      <p className="text-sm text-warning-foreground font-medium">
                        {dependentes!.produtos.length} produto{dependentes!.produtos.length !== 1 ? "s" : ""} vinculado{dependentes!.produtos.length !== 1 ? "s" : ""} a esta categoria
                      </p>
                    </div>

                    <div className="border border-border rounded-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-muted/50 border-b border-border">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Produtos afetados</p>
                      </div>
                      <div className="divide-y divide-border max-h-40 overflow-y-auto">
                        {dependentes!.produtos.map((p) => (
                          <div key={p.id_produto} className="px-4 py-2.5 flex items-center gap-2">
                            <Package size={14} className="text-muted-foreground flex-shrink-0" />
                            <span className="text-sm font-medium text-foreground truncate">{p.nome_produto}</span>
                            <span className="text-[11px] text-muted-foreground font-mono ml-auto flex-shrink-0"><Redacted>{p.sku_produto}</Redacted></span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => setModoMigracao("bulk")}
                          className={`flex-1 text-xs font-semibold py-2 px-3 rounded-lg border transition-colors ${modoMigracao === "bulk" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:border-primary/50"}`}
                        >
                          Todos para uma categoria
                        </button>
                        <button
                          onClick={() => setModoMigracao("individual")}
                          className={`flex-1 text-xs font-semibold py-2 px-3 rounded-lg border transition-colors ${modoMigracao === "individual" ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:border-primary/50"}`}
                        >
                          Escolher individualmente
                        </button>
                      </div>

                      {modoMigracao === "bulk" ? (
                        <div className="space-y-3">
                          <Select value={categoriaDestino} onValueChange={(v) => { setCategoriaDestino(v); setAtributosValores({}); fetchAtributosCategoria(Number(v)); }}>
                            <SelectTrigger className="w-full bg-background border-border">
                              <SelectValue placeholder="Selecione a categoria de destino..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                {categoriasDestino.map((c) => (
                                  <SelectItem key={c.id_categoria} value={String(c.id_categoria)}>
                                    {c.nome_categoria}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                          {categoriaDestino && (atributosPorCategoria[Number(categoriaDestino)] ?? []).length > 0 && (
                            <div className="border border-border rounded-xl overflow-hidden">
                              <div className="px-4 py-2 bg-muted/50 border-b border-border">
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Atributos da categoria destino</p>
                              </div>
                              <div className="divide-y divide-border">
                                {dependentes!.produtos.map((p) => (
                                  <div key={p.id_produto} className="px-3 py-3 space-y-2">
                                    <p className="text-[12px] font-semibold text-foreground truncate">{p.nome_produto}</p>
                                    <div className="grid grid-cols-1 gap-1.5">
                                      {(atributosPorCategoria[Number(categoriaDestino)] ?? []).map((a) => (
                                        <div key={a.id_atributo} className="flex items-center gap-2">
                                          <label className="text-[11px] text-muted-foreground w-28 shrink-0 truncate">
                                            {a.nome_atributo}{!!a.obrigatorio_categoria_atributo && <span className="text-destructive ml-0.5">*</span>}
                                          </label>
                                          {a.opcoes?.length ? (
                                            <select
                                              value={atributosValores[p.id_produto]?.[a.id_atributo] ?? ""}
                                              onChange={(e) => setAtributoValor(p.id_produto, a.id_atributo, e.target.value)}
                                              className="flex-1 text-xs border border-border rounded-md px-2 py-1 bg-background text-foreground outline-none focus:ring-1 focus:ring-ring"
                                            >
                                              <option value="">—</option>
                                              {a.opcoes.map((op) => (
                                                <option key={op.id_atributo_opcao} value={op.valor_atributo_opcao}>{op.valor_atributo_opcao}</option>
                                              ))}
                                            </select>
                                          ) : (
                                            <input
                                              type="text"
                                              value={atributosValores[p.id_produto]?.[a.id_atributo] ?? ""}
                                              onChange={(e) => setAtributoValor(p.id_produto, a.id_atributo, e.target.value)}
                                              placeholder={a.nome_unidade ? `Ex: 10 ${a.nome_unidade}` : "Valor..."}
                                              className="flex-1 text-xs border border-border rounded-md px-2 py-1 bg-background text-foreground outline-none focus:ring-1 focus:ring-ring"
                                            />
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="border border-border rounded-xl overflow-hidden">
                          <div className="divide-y divide-border">
                            {dependentes!.produtos.map((p) => {
                              const catId = migracaoIndividual[p.id_produto] ? Number(migracaoIndividual[p.id_produto]) : null;
                              const atrsDestino = catId ? (atributosPorCategoria[catId] ?? []) : [];
                              return (
                                <div key={p.id_produto} className="px-3 py-2.5 space-y-2">
                                  <div className="flex items-center gap-3">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-medium text-foreground truncate">{p.nome_produto}</p>
                                      <p className="text-[11px] text-muted-foreground font-mono"><Redacted>{p.sku_produto}</Redacted></p>
                                    </div>
                                    <Select
                                      value={migracaoIndividual[p.id_produto] ?? ""}
                                      onValueChange={(v) => { setMigracaoIndividual((prev) => ({ ...prev, [p.id_produto]: v })); setAtributosValores((prev) => ({ ...prev, [p.id_produto]: {} })); fetchAtributosCategoria(Number(v)); }}
                                    >
                                      <SelectTrigger className="w-40 bg-background border-border text-xs h-8 shrink-0">
                                        <SelectValue placeholder="Destino..." />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectGroup>
                                          {categoriasDestino.map((c) => (
                                            <SelectItem key={c.id_categoria} value={String(c.id_categoria)}>
                                              {c.nome_categoria}
                                            </SelectItem>
                                          ))}
                                        </SelectGroup>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  {atrsDestino.length > 0 && (
                                    <div className="grid grid-cols-1 gap-1.5 pl-1">
                                      {atrsDestino.map((a) => (
                                        <div key={a.id_atributo} className="flex items-center gap-2">
                                          <label className="text-[11px] text-muted-foreground w-28 shrink-0 truncate">
                                            {a.nome_atributo}{!!a.obrigatorio_categoria_atributo && <span className="text-destructive ml-0.5">*</span>}
                                          </label>
                                          {a.opcoes?.length ? (
                                            <select
                                              value={atributosValores[p.id_produto]?.[a.id_atributo] ?? ""}
                                              onChange={(e) => setAtributoValor(p.id_produto, a.id_atributo, e.target.value)}
                                              className="flex-1 text-xs border border-border rounded-md px-2 py-1 bg-background text-foreground outline-none focus:ring-1 focus:ring-ring"
                                            >
                                              <option value="">—</option>
                                              {a.opcoes.map((op) => (
                                                <option key={op.id_atributo_opcao} value={op.valor_atributo_opcao}>{op.valor_atributo_opcao}</option>
                                              ))}
                                            </select>
                                          ) : (
                                            <input
                                              type="text"
                                              value={atributosValores[p.id_produto]?.[a.id_atributo] ?? ""}
                                              onChange={(e) => setAtributoValor(p.id_produto, a.id_atributo, e.target.value)}
                                              placeholder={a.nome_unidade ? `Ex: 10 ${a.nome_unidade}` : "Valor..."}
                                              className="flex-1 text-xs border border-border rounded-md px-2 py-1 bg-background text-foreground outline-none focus:ring-1 focus:ring-ring"
                                            />
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Atributos órfãos */}
                {(dependentes?.atributos_orfaos.length ?? 0) > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 bg-info border border-info-foreground/25 rounded-xl px-4 py-3">
                      <Warning size={16} className="text-info-foreground flex-shrink-0" />
                      <p className="text-sm text-info-foreground font-medium">
                        {dependentes!.atributos_orfaos.length} atributo{dependentes!.atributos_orfaos.length !== 1 ? "s" : ""} exclusivo{dependentes!.atributos_orfaos.length !== 1 ? "s" : ""} desta categoria {dependentes!.atributos_orfaos.length !== 1 ? "serão excluídos" : "será excluído"}
                      </p>
                    </div>
                    <div className="border border-border rounded-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-muted/50 border-b border-border">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Atributos órfãos</p>
                      </div>
                      <div className="divide-y divide-border">
                        {dependentes!.atributos_orfaos.map((a) => (
                          <div key={a.id_atributo} className="px-4 py-2.5 flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">{a.nome_atributo}</span>
                            <span className="text-[11px] text-muted-foreground font-mono ml-auto">#{a.id_atributo}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Esses atributos não pertencem a nenhuma outra categoria e serão excluídos permanentemente.
                    </p>
                  </div>
                )}

                {dependentes?.produtos.length === 0 && dependentes?.atributos_orfaos.length === 0 && (
                  <p className="text-sm text-muted-foreground bg-muted rounded-xl px-4 py-3">
                    Nenhum produto ou atributo depende desta categoria. A exclusão é segura.
                  </p>
                )}
              </>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button
              variant="destructive"
              disabled={
                deletando ||
                carregandoDeps ||
                ((dependentes?.produtos.length ?? 0) > 0 && modoMigracao === "bulk" && !categoriaDestino) ||
                ((dependentes?.produtos.length ?? 0) > 0 && modoMigracao === "individual" && dependentes!.produtos.some((p) => !migracaoIndividual[p.id_produto]))
              }
              onClick={confirmarDelete}
            >
              {deletando ? "Excluindo..." : "Excluir categoria"}
            </Button>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deletando}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Categories;

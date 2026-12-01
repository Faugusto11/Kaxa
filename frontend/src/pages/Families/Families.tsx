import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, MagnifyingGlass, PencilIcon, Trash, Tag, X, ListBullets, Package } from "@phosphor-icons/react";
import toast from "react-hot-toast";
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
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import { Redacted } from "@/Context/DemoModeContext";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import type { FamilieModel } from "@/model/familiaModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import { useParametroUrl, useParametroUrlNumero } from "@/lib/useParametroUrl";

type ProdutoResumo = {
  id_produto: number;
  nome_produto: string;
  sku_produto: string;
};

const Families = () => {
  const navigate = useNavigate();
  const { allFamilies, carregando, deletarFamilia } = useFamiliesContext();

  // Busca e página na URL (#64): voltar de um produto aberto daqui devolve a lista como estava.
  const [busca, setBusca] = useParametroUrl("busca");
  const [paginaUrl, setPaginaAtual] = useParametroUrlNumero("pagina");
  const [familiasPorPagina, setFamiliasPorPagina] = useState("20");
  const familiasPesquisadas = useMemo(
    () => allFamilies.filter((p) => p.nome_familia.toLocaleLowerCase().includes(busca.toLocaleLowerCase())),
    [allFamilies, busca],
  );

  // A página da URL pode não existir mais (lista encolheu, link antigo): limita no render.
  const ultimaPagina = Math.max(0, Math.ceil(familiasPesquisadas.length / parseInt(familiasPorPagina)) - 1);
  const paginaAtual = carregando ? paginaUrl : Math.min(paginaUrl, ultimaPagina);
  const offsetFam = paginaAtual * parseInt(familiasPorPagina);
  const limitFam = offsetFam + parseInt(familiasPorPagina);
  const familiasPaginadas = familiasPesquisadas.slice(offsetFam, limitFam);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [familyToDelete, setFamilyToDelete] = useState<number | null>(null);
  const familiaSelecionada = allFamilies.find((f) => f.id_familia === familyToDelete) ?? null;

  // Modal — lista rápida de produtos de uma família, com busca interna
  const [produtosOpen, setProdutosOpen] = useState(false);
  const [familiaProdutosAtual, setFamiliaProdutosAtual] = useState<FamilieModel | null>(null);
  const [produtosLista, setProdutosLista] = useState<ProdutoResumo[]>([]);
  const [produtosFiltrados, setProdutosFiltrados] = useState<ProdutoResumo[]>([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(false);
  const [buscaProdutos, setBuscaProdutos] = useState("");

  const confirmDelete = async () => {
    if (familyToDelete !== null) {
      try {
        await deletarFamilia(familyToDelete);
        toast.success("Família excluída com sucesso.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao excluir família.");
      }
    }
    setDeleteModalOpen(false);
    setFamilyToDelete(null);
  };

  function handleSearchFamilie(value: string) {
    setBusca(value);
    setPaginaAtual(0);
  }

  async function abrirProdutos(familia: FamilieModel) {
    setFamiliaProdutosAtual(familia);
    setProdutosLista([]);
    setProdutosFiltrados([]);
    setBuscaProdutos("");
    setProdutosOpen(true);
    setCarregandoProdutos(true);
    try {
      const res = await fetch(`/api/familias/${familia.id_familia}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar produtos da família.");
      setProdutosLista(data.produtos ?? []);
      setProdutosFiltrados(data.produtos ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar produtos da família.");
    } finally {
      setCarregandoProdutos(false);
    }
  }

  function filtrarProdutosModal(valor: string) {
    setBuscaProdutos(valor);
    const lower = valor.toLocaleLowerCase();
    setProdutosFiltrados(
      valor === ""
        ? produtosLista
        : produtosLista.filter(
            (p) =>
              p.nome_produto.toLocaleLowerCase().includes(lower) ||
              String(p.sku_produto ?? "").toLocaleLowerCase().includes(lower),
          ),
    );
  }

  function irParaProduto(idProduto: number) {
    setProdutosOpen(false);
    navigate(`/produtos/view/${idProduto}`);
  }

  return (
    <div className={CLASSE_PAGINA}>

      <div className="bg-card rounded-xl shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-end">
          <div className="relative w-full lg:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              value={busca}
              onChange={(e) => handleSearchFamilie(e.target.value)}
              type="text"
              placeholder="Buscar família..."
              className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
            {busca && (
              <button
                onClick={() => handleSearchFamilie("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex w-full lg:w-auto gap-3 items-center">
            <Link to="/familias/criar" className="w-full lg:w-auto">
              <Button className="w-full py-5">
                <Plus size={18} className="mr-2" />
                Nova Família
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
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Família
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">
                  Produtos
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carregando ? (
                <TableLoadingRow colSpan={3} texto="Carregando famílias..." />
              ) : familiasPesquisadas.length === 0 ? (
                <TableEmptyRow
                  colSpan={3}
                  icone={Tag}
                  titulo={allFamilies.length === 0 ? "Nenhuma família cadastrada" : "Nenhum resultado para a busca"}
                  dica={allFamilies.length === 0 ? "Use \"Nova Família\" para agrupar produtos equivalentes." : undefined}
                />
              ) : familiasPaginadas.map((family) => (
                <tr
                  key={family.id_familia}
                  className="hover:bg-muted/50 transition-colors"
                >
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary hidden sm:flex items-center justify-center border border-primary/20 shrink-0">
                        <Tag size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground">
                          {family.nome_familia}
                        </h3>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center">
                    {family.total_produtos > 0 ? (
                      <button
                        onClick={() => abrirProdutos(family)}
                        className="inline-flex flex-col items-center gap-0.5 group cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-foreground bg-muted group-hover:bg-muted/70 border border-border px-2.5 py-1 rounded-lg transition-colors">
                          <ListBullets size={13} className="text-muted-foreground" />
                          {family.total_produtos} {family.total_produtos === 1 ? "produto" : "produtos"}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {Number(family.total_estoque)} em estoque
                        </span>
                      </button>
                    ) : (
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[12px] font-medium text-muted-foreground">0 produtos</span>
                        <span className="text-[11px] text-muted-foreground">0 em estoque</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Link to={`/familias/editar/${family.id_familia}`}>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30"
                        >
                          <PencilIcon size={15} />
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
                        onClick={() => {
                          setFamilyToDelete(family.id_familia);
                          setDeleteModalOpen(true);
                        }}
                      >
                        <Trash size={16} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {familiasPesquisadas.length > parseInt(familiasPorPagina) && (
          <div className="px-4 md:px-6 py-4 border-t border-border flex items-center text-sm bg-sidebar">
            <div className="flex items-center justify-between gap-4 w-full">
              <Field orientation="horizontal" className="w-fit">
                <FieldLabel htmlFor="select-fam-per-page">Por página</FieldLabel>
                <select
                  id="select-fam-per-page"
                  value={familiasPorPagina}
                  onChange={(e) => { setFamiliasPorPagina(e.target.value); setPaginaAtual(0); }}
                  className="h-9 px-2 text-sm border border-border rounded-lg bg-background"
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
                      className={`${offsetFam === 0 && "cursor-not-allowed pointer-events-none border-none opacity-50"} border border-ring cursor-pointer`}
                      onClick={() => { if (paginaAtual > 0) setPaginaAtual(paginaAtual - 1); }}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext text="Próximo"
                      className={`${limitFam >= familiasPesquisadas.length && "cursor-not-allowed pointer-events-none border-none opacity-50"} border border-ring cursor-pointer`}
                      onClick={() => { if (limitFam < familiasPesquisadas.length) setPaginaAtual(paginaAtual + 1); }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </div>
        )}
      </div>

      {/* Modal — lista rápida de produtos da família */}
      <Dialog open={produtosOpen} onOpenChange={setProdutosOpen}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <ListBullets size={18} className="text-primary" />
              Produtos — {familiaProdutosAtual?.nome_familia}
            </DialogTitle>
          </DialogHeader>

          <div className="shrink-0 px-6 pt-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
              </div>
              <input
                value={buscaProdutos}
                onChange={(e) => filtrarProdutosModal(e.target.value)}
                type="text"
                placeholder="Buscar por nome ou SKU..."
                className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              />
              {buscaProdutos && (
                <button
                  onClick={() => filtrarProdutosModal("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="px-6 py-4">
            {carregandoProdutos ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : produtosFiltrados.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {produtosLista.length === 0 ? "Nenhum produto vinculado." : "Nenhum resultado para a busca."}
              </p>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden">
                <div className="divide-y divide-border">
                  {produtosFiltrados.map((p) => (
                    <button
                      key={p.id_produto}
                      onClick={() => irParaProduto(p.id_produto)}
                      className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-muted/60 transition-colors text-left cursor-pointer"
                    >
                      <div className="h-8 w-8 rounded-lg bg-muted border border-border flex items-center justify-center flex-shrink-0">
                        <Package size={14} className="text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{p.nome_produto}</p>
                        <p className="text-[11px] text-muted-foreground font-mono">SKU: <Redacted>{p.sku_produto}</Redacted></p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-between items-center sm:justify-between">
            <Link
              to={`/familias/editar/${familiaProdutosAtual?.id_familia}`}
              className="text-xs font-medium text-primary hover:underline"
              onClick={() => setProdutosOpen(false)}
            >
              Gerenciar produtos desta família
            </Link>
            <Button variant="ghost" onClick={() => setProdutosOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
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
              <span className="font-semibold text-foreground">{familiaSelecionada?.nome_familia}</span>.
            </p>
            <p className="text-sm text-muted-foreground bg-muted rounded-xl px-4 py-3">
              Os produtos da família não são excluídos, só desvinculados.
            </p>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" onClick={confirmDelete}>
              Excluir família
            </Button>
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Families;

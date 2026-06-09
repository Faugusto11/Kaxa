import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Redacted } from "@/Context/DemoModeContext";
import { ArrowClockwise, Plus, ArrowSquareOut, Megaphone, Link as LinkIcon, LinkBreak, MagnifyingGlass, X, Eye, PauseCircle, PencilSimple, Trash, DotsThreeVertical } from "@phosphor-icons/react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type StatusAnuncio = "rascunho" | "ativo" | "pausado" | "encerrado";
type TipoOrigem = "produto" | "familia" | "importado";

type AnuncioListagem = {
  id_anuncio: number;
  codigo_anuncio: string;
  titulo_anuncio: string;
  tipo_anuncio: "classico" | "premium";
  status_anuncio: StatusAnuncio;
  permalink_anuncio: string | null;
  tipo_origem_anuncio: TipoOrigem;
  id_familia: number | null;
  nome_familia: string | null;
  preco_minimo: number | null;
  quantidade_total: number;
  thumbnail: string | null;
};

type FamiliaOpcao = {
  id_familia: number;
  nome_familia: string;
};

const STATUS_LABEL: Record<StatusAnuncio, string> = {
  rascunho: "Rascunho",
  ativo: "Ativo",
  pausado: "Pausado",
  encerrado: "Encerrado",
};

const STATUS_CLASS: Record<StatusAnuncio, string> = {
  rascunho: "bg-muted text-muted-foreground",
  ativo: "bg-primary/15 text-primary",
  pausado: "bg-warning text-warning-foreground",
  encerrado: "bg-muted text-muted-foreground",
};

const TIPO_ANUNCIO_LABEL: Record<"classico" | "premium", string> = {
  classico: "Clássico",
  premium: "Premium",
};

const formatarPreco = (valor: number | null) => {
  if (valor === null) return "—";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

type ModalVincularProps = {
  anuncio: AnuncioListagem;
  familias: FamiliaOpcao[];
  onConfirm: (idFamilia: number | null) => Promise<void>;
  onClose: () => void;
};

const ModalVincularFamilia = ({ anuncio, familias, onConfirm, onClose }: ModalVincularProps) => {
  const [selecionada, setSelecionada] = useState<number | "">(anuncio.id_familia ?? "");
  const [salvando, setSalvando] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  const handleConfirm = async () => {
    setSalvando(true);
    try {
      await onConfirm(selecionada === "" ? null : selecionada);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao vincular família.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-bold text-foreground mb-1">Vincular à Família</h2>
        <p className="text-sm text-muted-foreground mb-4 truncate" title={anuncio.titulo_anuncio}>
          {anuncio.titulo_anuncio}
        </p>

        <div className="mb-5">
          <label className="block text-sm font-medium text-foreground/80 mb-1.5">
            Família
          </label>
          <select
            value={selecionada}
            onChange={(e) => setSelecionada(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-muted
                       focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green"
          >
            <option value="">— Sem vínculo —</option>
            {familias.map((f) => (
              <option key={f.id_familia} value={f.id_familia}>
                {f.nome_familia}
              </option>
            ))}
          </select>
          {familias.length === 0 && (
            <p className="text-xs text-muted-foreground mt-1.5">
              Nenhuma família cadastrada. Crie uma em{" "}
              <Link to="/familias" className="underline text-modamym-green" onClick={onClose}>
                Famílias
              </Link>
              .
            </p>
          )}
        </div>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            disabled={salvando}
            className="px-4 py-2 text-sm font-medium text-muted-foreground bg-muted rounded-lg hover:bg-muted transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={salvando}
            className="px-4 py-2 text-sm font-semibold text-white bg-modamym-green rounded-lg hover:bg-green-700 transition-colors disabled:opacity-60"
          >
            {salvando ? "Salvando..." : "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
};

const Ads = () => {
  const [anuncios, setAnuncios] = useState<AnuncioListagem[]>([]);
  const [filtrados, setFiltrados] = useState<AnuncioListagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<StatusAnuncio | "">("");

  const [modalAnuncio, setModalAnuncio] = useState<AnuncioListagem | null>(null);
  const [familias, setFamilias] = useState<FamiliaOpcao[]>([]);

  useEffect(() => {
    carregarAnuncios();
    carregarFamilias();
  }, []);

  useEffect(() => {
    aplicarFiltros(anuncios, busca, filtroStatus);
  }, [busca, filtroStatus, anuncios]);

  async function carregarAnuncios() {
    try {
      setCarregando(true);
      const res = await fetch("/api/anuncios/", { credentials: "include" });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Erro ao carregar anúncios.");
        return;
      }

      setAnuncios(data.anuncios ?? []);
    } catch {
      toast.error("Erro ao carregar anúncios.");
    } finally {
      setCarregando(false);
    }
  }

  async function carregarFamilias() {
    try {
      const res = await fetch("/api/familias/", { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao carregar famílias.");
        return;
      }
      setFamilias(
        (data.families ?? []).map((f: { id_familia: number; nome_familia: string }) => ({
          id_familia: f.id_familia,
          nome_familia: f.nome_familia,
        })),
      );
    } catch (err) {
      toast.error("Erro ao carregar famílias para vinculação.");
      console.error(err);
    }
  }

  async function sincronizarML() {
    setSincronizando(true);
    const toastId = toast.loading("Sincronizando com Mercado Livre...");
    try {
      const res = await fetch("/api/anuncios/sincronizar-ml", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Erro ao sincronizar.", { id: toastId });
        return;
      }

      toast.success(
        `Sincronizado: ${data.inseridos} novo${data.inseridos !== 1 ? "s" : ""}, ${data.atualizados} atualizado${data.atualizados !== 1 ? "s" : ""}.`,
        { id: toastId },
      );
      await carregarAnuncios();
    } catch {
      toast.error("Erro ao sincronizar.", { id: toastId });
    } finally {
      setSincronizando(false);
    }
  }

  async function abrirModal(anuncio: AnuncioListagem) {
    await carregarFamilias();
    setModalAnuncio(anuncio);
  }

  async function vincularFamilia(idAnuncio: number, idFamilia: number | null) {
    const res = await fetch(`/api/anuncios/${idAnuncio}/vincular-familia`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idFamilia }),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Erro ao vincular família.");
    }

    const acao = idFamilia ? "vinculado" : "desvinculado";
    toast.success(`Anúncio ${acao} com sucesso.`);

    setAnuncios((prev) =>
      prev.map((a) =>
        a.id_anuncio === idAnuncio
          ? {
              ...a,
              id_familia: idFamilia,
              nome_familia: familias.find((f) => f.id_familia === idFamilia)?.nome_familia ?? null,
            }
          : a,
      ),
    );
    setModalAnuncio(null);
  }

  function aplicarFiltros(lista: AnuncioListagem[], texto: string, status: StatusAnuncio | "") {
    let resultado = lista;

    if (texto.trim()) {
      const lower = texto.toLowerCase();
      resultado = resultado.filter(
        (a) =>
          a.titulo_anuncio.toLowerCase().includes(lower) ||
          a.codigo_anuncio.toLowerCase().includes(lower),
      );
    }

    if (status) {
      resultado = resultado.filter((a) => a.status_anuncio === status);
    }

    setFiltrados(resultado);
    setPaginaAtual(0);
  }

  const listaExibida = busca || filtroStatus ? filtrados : anuncios;

  const [paginaAtual, setPaginaAtual] = useState(0);
  const [anunciosPorPagina, setAnunciosPorPagina] = useState("20");

  const offsetAd = paginaAtual * parseInt(anunciosPorPagina);
  const limitAd = offsetAd + parseInt(anunciosPorPagina);
  const listaExibidaPaginada = listaExibida.slice(offsetAd, limitAd);

  const totalAtivos = anuncios.filter((a) => a.status_anuncio === "ativo").length;
  const totalPausados = anuncios.filter((a) => a.status_anuncio === "pausado").length;
  const totalEncerrados = anuncios.filter((a) => a.status_anuncio === "encerrado").length;

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">

      {/* Stats */}
      {!carregando && anuncios.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total", valor: anuncios.length, cor: "text-foreground", bg: "bg-card border-border" },
            { label: "Ativos", valor: totalAtivos, cor: "text-primary", bg: "bg-card border-border" },
            { label: "Pausados", valor: totalPausados, cor: "text-warning-foreground", bg: "bg-card border-border" },
            { label: "Encerrados", valor: totalEncerrados, cor: "text-muted-foreground", bg: "bg-card border-border" },
          ].map(({ label, valor, cor, bg }) => (
            <div key={label} className={`rounded-xl shadow-sm border p-4 shrink-0 hover:bg-muted transition-colors ${bg}`}>
              <p className="text-xs text-muted-foreground font-medium">{label}</p>
              <p className={`text-xl md:text-2xl font-bold mt-2 ${cor}`}>{valor}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filtros e ações */}
      <div className="bg-card rounded-xl shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-y-4 gap-x-4 justify-between items-center">
          <div className="relative w-full md:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por título ou código MLB..."
              className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-muted text-sm placeholder-muted-foreground
                         focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
            {busca && (
              <button
                onClick={() => setBusca("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex flex-col md:flex-row w-full md:w-auto gap-y-4 gap-x-3 items-stretch md:items-center">
            <div className="relative flex-1 md:flex-none">
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value as StatusAnuncio | "")}
                className="appearance-none w-full md:w-40 pl-3 pr-8 py-2.5 border border-border rounded-lg bg-muted text-sm
                           focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              >
                <option value="">Todos os status</option>
                <option value="ativo">Ativos</option>
                <option value="pausado">Pausados</option>
                <option value="encerrado">Encerrados</option>
                <option value="rascunho">Rascunhos</option>
              </select>
              {filtroStatus ? (
                <button
                  onClick={() => setFiltroStatus("")}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X size={15} />
                </button>
              ) : (
                <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
                  <svg className="h-3.5 w-3.5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              )}
            </div>

            <Button
              variant="outline"
              onClick={sincronizarML}
              disabled={sincronizando}
              title="Sincronizar com Mercado Livre"
              className="rounded-xl py-5"
            >
              <ArrowClockwise className={`h-4 w-4 flex-shrink-0 ${sincronizando ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sincronizar ML</span>
            </Button>

            <Link to="/anuncios/criar">
              <Button className="rounded-xl py-5 w-full">
                <Plus size={18} />
                Novo Anúncio
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Anúncio</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Família</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Código ML</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Tipo</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Preço</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">Qtd.</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">Status</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carregando ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <ArrowClockwise className="h-6 w-6 animate-spin" />
                      <span className="text-sm">Carregando anúncios...</span>
                    </div>
                  </td>
                </tr>
              ) : listaExibida.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                        <Megaphone className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">
                          {anuncios.length === 0
                            ? "Nenhum anúncio encontrado"
                            : "Nenhum resultado para os filtros aplicados"}
                        </p>
                        {anuncios.length === 0 && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Clique em <span className="font-medium">"Sincronizar ML"</span> para importar seus anúncios do Mercado Livre.
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                listaExibidaPaginada.map((anuncio) => (
                  <tr
                    key={anuncio.id_anuncio}
                    className={`hover:bg-muted/50 transition-colors ${
                      anuncio.status_anuncio === "encerrado" ? "opacity-55" : ""
                    }`}
                  >
                    {/* Anúncio */}
                    <td className="px-4 md:px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-muted border border-border flex-shrink-0 overflow-hidden">
                          {anuncio.thumbnail ? (
                            <img
                              src={anuncio.thumbnail}
                              alt={anuncio.titulo_anuncio}
                              className="h-full w-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = "none";
                              }}
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center">
                              <Megaphone className="h-4 w-4 text-border" />
                            </div>
                          )}
                        </div>
                        <p
                          className="text-sm font-semibold text-foreground truncate max-w-[160px] md:max-w-[280px]"
                          title={anuncio.titulo_anuncio}
                        >
                          {anuncio.titulo_anuncio}
                        </p>
                      </div>
                    </td>

                    {/* Família */}
                    <td className="px-4 md:px-6 py-4 hidden md:table-cell">
                      {anuncio.tipo_origem_anuncio === "importado" ? (
                        <div className="flex items-center gap-1.5">
                          {anuncio.nome_familia ? (
                            <>
                              <span className="text-xs text-info-foreground bg-info px-2 py-0.5 rounded font-medium truncate max-w-[100px]" title={anuncio.nome_familia}>
                                {anuncio.nome_familia}
                              </span>
                              <button
                                onClick={() => abrirModal(anuncio)}
                                title="Alterar família"
                                className="p-1 rounded text-muted-foreground hover:text-modamym-green hover:bg-primary/10 transition-colors"
                              >
                                <LinkIcon className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => abrirModal(anuncio)}
                              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-modamym-green hover:bg-primary/10 px-2 py-1 rounded transition-colors"
                              title="Vincular à família"
                            >
                              <LinkBreak className="h-3 w-3" />
                              <span>Vincular</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[12px] text-muted-foreground">—</span>
                      )}
                    </td>

                    {/* Código ML */}
                    <td className="px-4 md:px-6 py-4">
                      <span className="font-mono text-[12px] text-muted-foreground">
                        <Redacted>{anuncio.codigo_anuncio}</Redacted>
                      </span>
                    </td>

                    {/* Tipo */}
                    <td className="px-4 md:px-6 py-4">
                      <span className={`text-[12px] font-medium ${anuncio.tipo_anuncio === "premium" ? "text-warning-foreground" : "text-muted-foreground"}`}>
                        {TIPO_ANUNCIO_LABEL[anuncio.tipo_anuncio]}
                      </span>
                    </td>

                    {/* Preço */}
                    <td className="px-4 md:px-6 py-4 text-right">
                      <span className="text-[13px] md:text-sm font-bold text-foreground">
                        {formatarPreco(anuncio.preco_minimo)}
                      </span>
                    </td>

                    {/* Quantidade */}
                    <td className="px-4 md:px-6 py-4 text-center">
                      <span className={`text-[12px] font-semibold ${anuncio.quantidade_total === 0 ? "text-destructive" : "text-muted-foreground"}`}>
                        {anuncio.quantidade_total} un.
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 md:px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_CLASS[anuncio.status_anuncio]}`}>
                          {STATUS_LABEL[anuncio.status_anuncio]}
                        </span>
                        {anuncio.quantidade_total === 0 && anuncio.status_anuncio === "pausado" && (
                          <span className="text-[10px] text-destructive font-medium">Sem estoque</span>
                        )}
                      </div>
                    </td>

                    {/* Ações */}
                    <td className="px-4 md:px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-1.5">
                        <Link to={`/anuncios/view/${anuncio.id_anuncio}`}>
                          <Button variant="outline" size="icon" className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10 border-primary/30" title="Ver detalhes">
                            <Eye size={15} />
                          </Button>
                        </Link>

                        {anuncio.permalink_anuncio ? (
                          <a href={anuncio.permalink_anuncio} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted border-border" title="Ver no Mercado Livre">
                              <ArrowSquareOut size={15} />
                            </Button>
                          </a>
                        ) : (
                          <Button variant="outline" size="icon" className="h-8 w-8 text-muted-foreground/40 border-border/50 cursor-not-allowed" disabled title="Sem link disponível">
                            <ArrowSquareOut size={15} />
                          </Button>
                        )}

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted border-border">
                              <DotsThreeVertical size={15} />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem className="gap-2 cursor-pointer">
                              <PauseCircle size={14} />
                              Pausar
                            </DropdownMenuItem>
                            <DropdownMenuItem className="gap-2 cursor-pointer">
                              <PencilSimple size={14} />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10">
                              <Trash size={14} />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {!carregando && listaExibida.length > parseInt(anunciosPorPagina) && (
          <div className="px-4 md:px-6 py-4 border-t border-border flex items-center text-sm bg-sidebar">
            <div className="flex items-center justify-between gap-4 w-full">
              <Field orientation="horizontal" className="w-fit">
                <FieldLabel htmlFor="select-ad-per-page">Por página</FieldLabel>
                <select
                  id="select-ad-per-page"
                  value={anunciosPorPagina}
                  onChange={(e) => { setAnunciosPorPagina(e.target.value); setPaginaAtual(0); }}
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
                      className={`${offsetAd === 0 && "cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                      onClick={() => { if (paginaAtual > 0) setPaginaAtual((p) => p - 1); }}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext text="Próximo"
                      className={`${limitAd >= listaExibida.length && "cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                      onClick={() => { if (limitAd < listaExibida.length) setPaginaAtual((p) => p + 1); }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </div>
        )}
      </div>

      {/* Modal vincular família */}
      {modalAnuncio && (
        <ModalVincularFamilia
          anuncio={modalAnuncio}
          familias={familias}
          onConfirm={(idFamilia) => vincularFamilia(modalAnuncio.id_anuncio, idFamilia)}
          onClose={() => setModalAnuncio(null)}
        />
      )}
    </div>
  );
};

export default Ads;

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAnuncioContext } from "@/Context/AdsContext";
import { ArrowClockwise, Plus, ArrowSquareOut, Megaphone, Link as LinkIcon, LinkBreak, MagnifyingGlass, X, Eye, PauseCircle, PlayCircle, PencilSimple, XCircle, DotsThreeVertical, ArrowUp, ArrowDown, ArrowsDownUp, FunnelSimple, Stack, Trash, CloudArrowDown } from "@phosphor-icons/react";
import toast from "react-hot-toast";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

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
  id_produto: number | null;
  nome_produto: string | null;
  preco_minimo: number | null;
  preco_maximo: number | null;
  quantidade_total: number;
  total_itens: number;
  total_variacoes: number;
  thumbnail: string | null;
};

type VinculosDisponiveis = {
  familias: { id_familia: number; nome_familia: string }[];
  produtos: { id_produto: number; nome_produto: string; sku_produto: string }[];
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

// Prioridade de exibição padrão: ativos antes de pausados, depois rascunhos e encerrados por último.
const STATUS_PESO: Record<StatusAnuncio, number> = {
  ativo: 0,
  pausado: 1,
  rascunho: 2,
  encerrado: 3,
};

const formatarPreco = (valor: number | null) => {
  if (valor === null) return "—";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

type ModalVincularProps = {
  anuncio: AnuncioListagem;
  vinculos: VinculosDisponiveis;
  onConfirm: (tipo: "familia" | "produto" | "desvincular", id: number | null) => Promise<void>;
  onClose: () => void;
};

const valorInicial = (anuncio: AnuncioListagem): string => {
  if (anuncio.id_familia) return `familia:${anuncio.id_familia}`;
  if (anuncio.id_produto) return `produto:${anuncio.id_produto}`;
  return "";
};

const ModalVincularFamilia = ({ anuncio, vinculos, onConfirm, onClose }: ModalVincularProps) => {
  const [selecionado, setSelecionado] = useState<string>(valorInicial(anuncio));
  const [salvando, setSalvando] = useState(false);

  const handleConfirm = async () => {
    setSalvando(true);
    try {
      if (selecionado === "") {
        await onConfirm("desvincular", null);
      } else {
        const [tipo, idStr] = selecionado.split(":");
        await onConfirm(tipo as "familia" | "produto", Number(idStr));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao vincular.");
    } finally {
      setSalvando(false);
    }
  };

  const semOpcoes = vinculos.familias.length === 0 && vinculos.produtos.length === 0;

  return (
    <Dialog open onOpenChange={(v) => { if (!v && !salvando) onClose(); }}>
      <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border min-w-0">
          <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <LinkIcon size={16} className="text-primary" />
            Vincular Anúncio
          </DialogTitle>
          <p className="text-sm text-muted-foreground truncate mt-1" title={anuncio.titulo_anuncio}>
            {anuncio.titulo_anuncio}
          </p>
        </DialogHeader>

        <div className="px-6 py-5">
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
            Família ou Produto
          </label>
          <select
            value={selecionado}
            onChange={(e) => setSelecionado(e.target.value)}
            className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-muted
                       focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green"
          >
            <option value="">— Sem vínculo —</option>
            {vinculos.familias.length > 0 && (
              <optgroup label="Famílias">
                {vinculos.familias.map((f) => (
                  <option key={`familia:${f.id_familia}`} value={`familia:${f.id_familia}`}>
                    {f.nome_familia}
                  </option>
                ))}
              </optgroup>
            )}
            {vinculos.produtos.length > 0 && (
              <optgroup label="Produtos individuais">
                {vinculos.produtos.map((p) => (
                  <option key={`produto:${p.id_produto}`} value={`produto:${p.id_produto}`}>
                    {p.nome_produto}{p.sku_produto ? ` — ${p.sku_produto}` : ""}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {semOpcoes && (
            <p className="text-xs text-muted-foreground mt-1.5">
              Nenhuma família ou produto individual disponível. Crie em{" "}
              <Link to="/familias" className="underline text-primary" onClick={onClose}>Famílias</Link>{" "}
              ou{" "}
              <Link to="/produtos" className="underline text-primary" onClick={onClose}>Produtos</Link>.
            </p>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
          <Button onClick={handleConfirm} disabled={salvando}>
            {salvando ? "Salvando..." : "Confirmar"}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// Fora do componente: declarado no corpo do render, o React trataria como um tipo novo a cada
// atualização e remontaria o ícone. Por isso o estado de ordenação chega por prop.
const SortIcon = ({ coluna, sortColuna, sortDirecao }: { coluna: string; sortColuna: string | null; sortDirecao: "asc" | "desc" }) => {
  if (sortColuna !== coluna) return <ArrowsDownUp size={11} className="opacity-30 flex-shrink-0" />;
  return sortDirecao === "asc"
    ? <ArrowUp size={11} className="text-primary flex-shrink-0" />
    : <ArrowDown size={11} className="text-primary flex-shrink-0" />;
};

const Ads = () => {
  const navigate = useNavigate();
  const { alterarStatusAnuncio, sincronizarAnuncio, excluirAnuncio } = useAnuncioContext();
  const [anuncios, setAnuncios] = useState<AnuncioListagem[]>([]);
  const [filtrados, setFiltrados] = useState<AnuncioListagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [progressoSync, setProgressoSync] = useState<number | null>(null);

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<StatusAnuncio | "">("");
  const [filtroTipo, setFiltroTipo] = useState<"classico" | "premium" | "">("");
  const [sortColuna, setSortColuna] = useState<string | null>(null);
  const [sortDirecao, setSortDirecao] = useState<"asc" | "desc">("asc");

  const [modalAnuncio, setModalAnuncio] = useState<AnuncioListagem | null>(null);
  const [encerrarAlvo, setEncerrarAlvo] = useState<AnuncioListagem | null>(null);
  const [encerrando, setEncerrando] = useState(false);
  const [excluirAlvo, setExcluirAlvo] = useState<AnuncioListagem | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [sincronizandoId, setSincronizandoId] = useState<number | null>(null);
  const [vinculosDisponiveis, setVinculosDisponiveis] = useState<VinculosDisponiveis>({ familias: [], produtos: [] });

  useEffect(() => {
    carregarAnuncios();
    carregarVinculos();
  }, []);

  useEffect(() => {
    aplicarFiltros(anuncios, busca, filtroStatus, filtroTipo);
  }, [busca, filtroStatus, filtroTipo, anuncios]);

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

  async function carregarVinculos() {
    try {
      const res = await fetch("/api/anuncios/vinculos-disponiveis", { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      setVinculosDisponiveis({ familias: data.familias ?? [], produtos: data.produtos ?? [] });
    } catch (err) {
      console.error("Erro ao carregar vínculos:", err);
    }
  }

  async function sincronizarML() {
    setSincronizando(true);
    setProgressoSync(0);
    const toastId = toast.loading("Sincronizando com Mercado Livre... 0%");
    try {
      const res = await fetch("/api/anuncios/sincronizar-ml", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok || !res.body) {
        toast.error("Erro ao sincronizar.", { id: toastId });
        return;
      }

      // Lê o stream NDJSON linha a linha. Cada linha é um evento JSON:
      // {tipo:"progresso",percent}, {tipo:"fim",...resultado} ou {tipo:"erro",error}.
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalizou = false;

      const processarLinha = (linha: string) => {
        const texto = linha.trim();
        if (!texto) return;
        let ev: { tipo?: string; percent?: number; inseridos?: number; atualizados?: number; error?: string };
        try {
          ev = JSON.parse(texto);
        } catch {
          return;
        }
        if (ev.tipo === "progresso") {
          setProgressoSync(ev.percent ?? 0);
          toast.loading(`Sincronizando com Mercado Livre... ${ev.percent ?? 0}%`, { id: toastId });
        } else if (ev.tipo === "fim") {
          finalizou = true;
          setProgressoSync(100);
          toast.success(
            `Sincronizado: ${ev.inseridos ?? 0} novo${(ev.inseridos ?? 0) !== 1 ? "s" : ""}, ${ev.atualizados ?? 0} atualizado${(ev.atualizados ?? 0) !== 1 ? "s" : ""}.`,
            { id: toastId },
          );
        } else if (ev.tipo === "erro") {
          finalizou = true;
          toast.error(ev.error || "Erro ao sincronizar.", { id: toastId });
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let quebra: number;
        while ((quebra = buffer.indexOf("\n")) >= 0) {
          processarLinha(buffer.slice(0, quebra));
          buffer = buffer.slice(quebra + 1);
        }
      }
      processarLinha(buffer);

      if (!finalizou) {
        toast.error("Sincronização interrompida.", { id: toastId });
        return;
      }
      await carregarAnuncios();
    } catch {
      toast.error("Erro ao sincronizar.", { id: toastId });
    } finally {
      setSincronizando(false);
      setProgressoSync(null);
    }
  }

  async function abrirModal(anuncio: AnuncioListagem) {
    await carregarVinculos();
    setModalAnuncio(anuncio);
  }

  async function vincular(idAnuncio: number, tipo: "familia" | "produto" | "desvincular", id: number | null) {
    const body =
      tipo === "familia" ? { tipo, idFamilia: id } :
      tipo === "produto" ? { tipo, idProduto: id } :
      { tipo };

    const res = await fetch(`/api/anuncios/${idAnuncio}/vincular`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Erro ao vincular.");
    }

    const acao = tipo === "desvincular" ? "desvinculado" : "vinculado";
    toast.success(`Anúncio ${acao} com sucesso.`);

    setAnuncios((prev) =>
      prev.map((a) => {
        if (a.id_anuncio !== idAnuncio) return a;
        if (tipo === "familia") {
          const familia = vinculosDisponiveis.familias.find((f) => f.id_familia === id);
          return { ...a, id_familia: id, nome_familia: familia?.nome_familia ?? null, id_produto: null, nome_produto: null };
        }
        if (tipo === "produto") {
          const produto = vinculosDisponiveis.produtos.find((p) => p.id_produto === id);
          return { ...a, id_produto: id, nome_produto: produto?.nome_produto ?? null, id_familia: null, nome_familia: null };
        }
        return { ...a, id_familia: null, nome_familia: null, id_produto: null, nome_produto: null };
      }),
    );
    setModalAnuncio(null);
  }

  async function alterarStatus(anuncio: AnuncioListagem, novoStatus: "ativo" | "pausado" | "encerrado") {
    const toastId = toast.loading("Atualizando status...");
    try {
      const avisos = await alterarStatusAnuncio(anuncio.id_anuncio, novoStatus);
      toast.success(novoStatus === "pausado" ? "Anúncio pausado." : "Anúncio ativado.", { id: toastId });
      for (const aviso of avisos) toast(aviso, { icon: "⚠️", duration: 12000 });
      setAnuncios((prev) =>
        prev.map((a) => (a.id_anuncio === anuncio.id_anuncio ? { ...a, status_anuncio: novoStatus } : a)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar status.", { id: toastId });
    }
  }

  async function confirmarEncerramento() {
    if (!encerrarAlvo) return;
    setEncerrando(true);
    try {
      await alterarStatus(encerrarAlvo, "encerrado");
      setEncerrarAlvo(null);
    } finally {
      setEncerrando(false);
    }
  }

  // Recarrega do ML só este anúncio (o "Sincronizar ML" do topo varre a conta inteira).
  async function sincronizarUm(anuncio: AnuncioListagem) {
    setSincronizandoId(anuncio.id_anuncio);
    const toastId = toast.loading("Sincronizando anúncio...");
    try {
      await sincronizarAnuncio(anuncio.id_anuncio);
      toast.success("Anúncio sincronizado com o Mercado Livre.", { id: toastId });
      await carregarAnuncios();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao sincronizar anúncio.", { id: toastId });
    } finally {
      setSincronizandoId(null);
    }
  }

  async function confirmarExclusao() {
    if (!excluirAlvo) return;
    setExcluindo(true);
    const toastId = toast.loading("Excluindo anúncio...");
    try {
      await excluirAnuncio(excluirAlvo.id_anuncio);
      toast.success("Anúncio excluído.", { id: toastId });
      setAnuncios((prev) => prev.filter((a) => a.id_anuncio !== excluirAlvo.id_anuncio));
      setExcluirAlvo(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir anúncio.", { id: toastId });
    } finally {
      setExcluindo(false);
    }
  }

  function aplicarFiltros(lista: AnuncioListagem[], texto: string, status: StatusAnuncio | "", tipo: "classico" | "premium" | "") {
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

    if (tipo) {
      resultado = resultado.filter((a) => a.tipo_anuncio === tipo);
    }

    setFiltrados(resultado);
    setPaginaAtual(0);
  }

  function forcarSort(coluna: string, direcao: "asc" | "desc") {
    setSortColuna(coluna);
    setSortDirecao(direcao);
    setPaginaAtual(0);
  }

  function aplicarOrdenacao(lista: AnuncioListagem[]): AnuncioListagem[] {
    // Sem ordenação manual: prioriza por status (ativos primeiro), mantendo a ordem original
    // (id desc) como desempate dentro de cada status.
    if (!sortColuna) {
      return [...lista].sort((a, b) => STATUS_PESO[a.status_anuncio] - STATUS_PESO[b.status_anuncio]);
    }
    return [...lista].sort((a, b) => {
      let va: string | number, vb: string | number;
      switch (sortColuna) {
        case "titulo": va = a.titulo_anuncio.toLowerCase(); vb = b.titulo_anuncio.toLowerCase(); break;
        case "codigo": va = a.codigo_anuncio.toLowerCase(); vb = b.codigo_anuncio.toLowerCase(); break;
        case "familia": va = (a.nome_familia ?? a.nome_produto ?? "").toLowerCase(); vb = (b.nome_familia ?? b.nome_produto ?? "").toLowerCase(); break;
        case "tipo": va = a.tipo_anuncio; vb = b.tipo_anuncio; break;
        case "preco": va = a.preco_minimo ?? -1; vb = b.preco_minimo ?? -1; break;
        case "quantidade": va = a.quantidade_total; vb = b.quantidade_total; break;
        case "status": va = a.status_anuncio; vb = b.status_anuncio; break;
        default: return 0;
      }
      if (va < vb) return sortDirecao === "asc" ? -1 : 1;
      if (va > vb) return sortDirecao === "asc" ? 1 : -1;
      return 0;
    });
  }

  const listaBase = busca || filtroStatus || filtroTipo ? filtrados : anuncios;
  const listaExibida = aplicarOrdenacao(listaBase);

  const [paginaAtual, setPaginaAtual] = useState(0);
  const [anunciosPorPagina, setAnunciosPorPagina] = useState("20");

  const offsetAd = paginaAtual * parseInt(anunciosPorPagina);
  const limitAd = offsetAd + parseInt(anunciosPorPagina);
  const listaExibidaPaginada = listaExibida.slice(offsetAd, limitAd);

  const totalAtivos = anuncios.filter((a) => a.status_anuncio === "ativo").length;
  const totalPausadosComEstoque = anuncios.filter((a) => a.status_anuncio === "pausado" && a.quantidade_total > 0).length;
  const totalPausadosSemEstoque = anuncios.filter((a) => a.status_anuncio === "pausado" && a.quantidade_total === 0).length;

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">

      {/* Stats */}
      {!carregando && anuncios.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total", valor: anuncios.length, cor: "text-foreground", bg: "bg-card border-border" },
            { label: "Ativos", valor: totalAtivos, cor: "text-primary", bg: "bg-card border-border" },
            { label: "Pausados", valor: totalPausadosComEstoque, cor: "text-warning-foreground", bg: "bg-card border-border" },
            { label: "Pausados sem estoque", valor: totalPausadosSemEstoque, cor: "text-destructive", bg: "bg-card border-border" },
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
              className="block w-full pl-10 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground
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
              <span className="hidden sm:inline">
                {sincronizando && progressoSync !== null ? `Sincronizando... ${progressoSync}%` : "Sincronizar ML"}
              </span>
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

      {/* Barra de progresso da sincronização */}
      {sincronizando && progressoSync !== null && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progressoSync}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">Sincronizando anúncios com o Mercado Livre... {progressoSync}%</p>
        </div>
      )}

      {/* Tabela */}
      <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[800px] md:min-w-0">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                {/* Anúncio — sort por nome */}
                <th className="px-4 md:px-6 py-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors">
                        Anúncio <SortIcon coluna="titulo" sortColuna={sortColuna} sortDirecao={sortDirecao} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "titulo" && sortDirecao === "asc" ? "text-primary" : ""}`} onClick={() => forcarSort("titulo", "asc")}><ArrowUp size={13} />A → Z</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "titulo" && sortDirecao === "desc" ? "text-primary" : ""}`} onClick={() => forcarSort("titulo", "desc")}><ArrowDown size={13} />Z → A</DropdownMenuItem>
                      {sortColuna === "titulo" && <><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => { setSortColuna(null); setPaginaAtual(0); }}><X size={13} />Limpar</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </th>
                {/* Família — sort por nome */}
                <th className="px-4 md:px-6 py-4 hidden md:table-cell">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors">
                        Família <SortIcon coluna="familia" sortColuna={sortColuna} sortDirecao={sortDirecao} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "familia" && sortDirecao === "asc" ? "text-primary" : ""}`} onClick={() => forcarSort("familia", "asc")}><ArrowUp size={13} />A → Z</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "familia" && sortDirecao === "desc" ? "text-primary" : ""}`} onClick={() => forcarSort("familia", "desc")}><ArrowDown size={13} />Z → A</DropdownMenuItem>
                      {sortColuna === "familia" && <><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => { setSortColuna(null); setPaginaAtual(0); }}><X size={13} />Limpar</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </th>
                {/* Tipo — filtro + sort */}
                <th className="px-4 md:px-6 py-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors">
                        Tipo
                        {filtroTipo ? <FunnelSimple size={11} className="text-primary flex-shrink-0" /> : <SortIcon coluna="tipo" sortColuna={sortColuna} sortDirecao={sortDirecao} />}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${filtroTipo === "classico" ? "text-primary" : ""}`} onClick={() => { setFiltroTipo(filtroTipo === "classico" ? "" : "classico"); setPaginaAtual(0); }}>Clássico</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${filtroTipo === "premium" ? "text-primary" : ""}`} onClick={() => { setFiltroTipo(filtroTipo === "premium" ? "" : "premium"); setPaginaAtual(0); }}>Premium</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "tipo" && sortDirecao === "asc" ? "text-primary" : ""}`} onClick={() => forcarSort("tipo", "asc")}><ArrowUp size={13} />A → Z</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "tipo" && sortDirecao === "desc" ? "text-primary" : ""}`} onClick={() => forcarSort("tipo", "desc")}><ArrowDown size={13} />Z → A</DropdownMenuItem>
                      {(filtroTipo || sortColuna === "tipo") && <><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => { setFiltroTipo(""); setSortColuna(null); setPaginaAtual(0); }}><X size={13} />Limpar tudo</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </th>
                {/* Preço — sort numérico */}
                <th className="px-4 md:px-6 py-4 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors ml-auto">
                        Preço <SortIcon coluna="preco" sortColuna={sortColuna} sortDirecao={sortDirecao} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "preco" && sortDirecao === "asc" ? "text-primary" : ""}`} onClick={() => forcarSort("preco", "asc")}><ArrowUp size={13} />Menor → Maior</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "preco" && sortDirecao === "desc" ? "text-primary" : ""}`} onClick={() => forcarSort("preco", "desc")}><ArrowDown size={13} />Maior → Menor</DropdownMenuItem>
                      {sortColuna === "preco" && <><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => { setSortColuna(null); setPaginaAtual(0); }}><X size={13} />Limpar</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </th>
                {/* Qtd. — sort numérico */}
                <th className="px-4 md:px-6 py-4 text-center">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors mx-auto">
                        Qtd. <SortIcon coluna="quantidade" sortColuna={sortColuna} sortDirecao={sortDirecao} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center" className="w-44">
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "quantidade" && sortDirecao === "asc" ? "text-primary" : ""}`} onClick={() => forcarSort("quantidade", "asc")}><ArrowUp size={13} />Menor → Maior</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "quantidade" && sortDirecao === "desc" ? "text-primary" : ""}`} onClick={() => forcarSort("quantidade", "desc")}><ArrowDown size={13} />Maior → Menor</DropdownMenuItem>
                      {sortColuna === "quantidade" && <><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => { setSortColuna(null); setPaginaAtual(0); }}><X size={13} />Limpar</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </th>
                {/* Status — filtro */}
                <th className="px-4 md:px-6 py-4 text-center">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors mx-auto">
                        Status
                        {filtroStatus ? <FunnelSimple size={11} className="text-primary flex-shrink-0" /> : <SortIcon coluna="status" sortColuna={sortColuna} sortDirecao={sortDirecao} />}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center" className="w-44">
                      {(["ativo", "pausado", "encerrado", "rascunho"] as StatusAnuncio[]).map((s) => (
                        <DropdownMenuItem key={s} className={`gap-2 cursor-pointer ${filtroStatus === s ? "text-primary" : ""}`} onClick={() => { setFiltroStatus(filtroStatus === s ? "" : s); setPaginaAtual(0); }}>
                          {STATUS_LABEL[s]}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "status" && sortDirecao === "asc" ? "text-primary" : ""}`} onClick={() => forcarSort("status", "asc")}><ArrowUp size={13} />A → Z</DropdownMenuItem>
                      <DropdownMenuItem className={`gap-2 cursor-pointer ${sortColuna === "status" && sortDirecao === "desc" ? "text-primary" : ""}`} onClick={() => forcarSort("status", "desc")}><ArrowDown size={13} />Z → A</DropdownMenuItem>
                      {(filtroStatus || sortColuna === "status") && <><DropdownMenuSeparator /><DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => { setFiltroStatus(""); setSortColuna(null); setPaginaAtual(0); }}><X size={13} />Limpar tudo</DropdownMenuItem></>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </th>
                <th className="px-4 md:px-6 py-4">
                  <span className="block text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carregando ? (
                <TableLoadingRow colSpan={7} texto="Carregando anúncios..." />
              ) : listaExibida.length === 0 ? (
                <TableEmptyRow
                  colSpan={7}
                  icone={Megaphone}
                  titulo={anuncios.length === 0 ? "Nenhum anúncio encontrado" : "Nenhum resultado para os filtros aplicados"}
                  dica={anuncios.length === 0 ? (
                    <>Clique em <span className="font-medium">"Sincronizar ML"</span> para importar seus anúncios do Mercado Livre.</>
                  ) : undefined}
                />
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
                        <div className="min-w-0">
                          <p
                            className="text-sm font-semibold text-foreground truncate max-w-[160px] md:max-w-[280px]"
                            title={anuncio.titulo_anuncio}
                          >
                            {anuncio.titulo_anuncio}
                          </p>
                          {anuncio.total_variacoes > 0 && (
                            <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-medium text-primary">
                              <Stack size={11} weight="bold" />
                              {anuncio.total_variacoes} variações
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Família / Produto vinculado */}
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
                                title="Alterar vínculo"
                                className="p-1 rounded text-muted-foreground hover:text-modamym-green hover:bg-primary/10 transition-colors"
                              >
                                <LinkIcon className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : anuncio.nome_produto ? (
                            <>
                              <span className="text-xs text-primary/80 bg-primary/10 px-2 py-0.5 rounded font-medium truncate max-w-[100px]" title={anuncio.nome_produto}>
                                {anuncio.nome_produto}
                              </span>
                              <button
                                onClick={() => abrirModal(anuncio)}
                                title="Alterar vínculo"
                                className="p-1 rounded text-muted-foreground hover:text-modamym-green hover:bg-primary/10 transition-colors"
                              >
                                <LinkIcon className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => abrirModal(anuncio)}
                              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-modamym-green hover:bg-primary/10 px-2 py-1 rounded transition-colors"
                              title="Vincular a família ou produto"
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

                    {/* Tipo */}
                    <td className="px-4 md:px-6 py-4">
                      <span className={`text-[12px] font-medium ${anuncio.tipo_anuncio === "premium" ? "text-warning-foreground" : "text-muted-foreground"}`}>
                        {TIPO_ANUNCIO_LABEL[anuncio.tipo_anuncio]}
                      </span>
                    </td>

                    {/* Preço */}
                    <td className="px-4 md:px-6 py-4 text-right">
                      <span className="text-[13px] md:text-sm font-bold text-foreground">
                        {anuncio.preco_maximo !== null && anuncio.preco_maximo !== anuncio.preco_minimo
                          ? `${formatarPreco(anuncio.preco_minimo)} – ${formatarPreco(anuncio.preco_maximo)}`
                          : formatarPreco(anuncio.preco_minimo)}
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
                            {anuncio.status_anuncio === "ativo" ? (
                              <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => alterarStatus(anuncio, "pausado")}>
                                <PauseCircle size={14} />
                                Pausar
                              </DropdownMenuItem>
                            ) : anuncio.status_anuncio === "pausado" ? (
                              <DropdownMenuItem
                                className="gap-2 cursor-pointer"
                                disabled={anuncio.quantidade_total === 0}
                                title={anuncio.quantidade_total === 0 ? "Sem estoque: informe uma quantidade antes de ativar" : undefined}
                                onClick={() => alterarStatus(anuncio, "ativo")}
                              >
                                <PlayCircle size={14} />
                                Ativar
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => navigate(`/anuncios/editar/${anuncio.id_anuncio}`)}>
                              <PencilSimple size={14} />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="gap-2 cursor-pointer"
                              disabled={sincronizandoId === anuncio.id_anuncio}
                              onClick={() => sincronizarUm(anuncio)}
                            >
                              <CloudArrowDown size={14} className={sincronizandoId === anuncio.id_anuncio ? "animate-pulse" : ""} />
                              {sincronizandoId === anuncio.id_anuncio ? "Sincronizando..." : "Sincronizar"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {/* Anúncio publicado (ativo/pausado) só pode ser encerrado; a exclusão do
                                registro local exige encerrá-lo antes — ver excluirAnuncio no backend. */}
                            {anuncio.status_anuncio === "ativo" || anuncio.status_anuncio === "pausado" ? (
                              <DropdownMenuItem
                                className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                                onClick={() => setEncerrarAlvo(anuncio)}
                              >
                                <XCircle size={14} />
                                Encerrar
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                                onClick={() => setExcluirAlvo(anuncio)}
                              >
                                <Trash size={14} />
                                Excluir
                              </DropdownMenuItem>
                            )}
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

      {/* Modal vincular */}
      {modalAnuncio && (
        <ModalVincularFamilia
          anuncio={modalAnuncio}
          vinculos={vinculosDisponiveis}
          onConfirm={(tipo, id) => vincular(modalAnuncio.id_anuncio, tipo, id)}
          onClose={() => setModalAnuncio(null)}
        />
      )}

      {/* Confirmar encerramento */}
      <Dialog open={!!encerrarAlvo} onOpenChange={(v) => { if (!v && !encerrando) setEncerrarAlvo(null); }}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <XCircle size={16} className="text-destructive" />
              Encerrar Anúncio
            </DialogTitle>
            <p className="text-sm text-muted-foreground truncate mt-1" title={encerrarAlvo?.titulo_anuncio}>
              {encerrarAlvo?.titulo_anuncio}
            </p>
          </DialogHeader>

          <div className="px-6 py-5 text-sm text-muted-foreground">
            O anúncio será encerrado no Mercado Livre e deixará de ser exibido aos compradores.
            O histórico de vendas é preservado. Para voltar a vender, será necessário republicá-lo.
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" onClick={confirmarEncerramento} disabled={encerrando}>
              {encerrando ? "Encerrando..." : "Encerrar"}
            </Button>
            <Button variant="outline" onClick={() => setEncerrarAlvo(null)} disabled={encerrando}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar exclusão do registro local */}
      <Dialog open={!!excluirAlvo} onOpenChange={(v) => { if (!v && !excluindo) setExcluirAlvo(null); }}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Trash size={16} className="text-destructive" />
              Excluir Anúncio
            </DialogTitle>
            <p className="text-sm text-muted-foreground truncate mt-1" title={excluirAlvo?.titulo_anuncio}>
              {excluirAlvo?.titulo_anuncio}
            </p>
          </DialogHeader>

          <div className="px-6 py-5 text-sm text-muted-foreground">
            O anúncio será removido deste sistema, junto com suas variações e imagens. O anúncio
            encerrado permanece no histórico do Mercado Livre e pode voltar a aparecer aqui em uma
            próxima sincronização.
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" onClick={confirmarExclusao} disabled={excluindo}>
              {excluindo ? "Excluindo..." : "Excluir"}
            </Button>
            <Button variant="outline" onClick={() => setExcluirAlvo(null)} disabled={excluindo}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Ads;

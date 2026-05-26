import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Plus, ExternalLink, Megaphone } from "lucide-react";
import toast from "react-hot-toast";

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
  preco_minimo: number | null;
  quantidade_total: number;
  thumbnail: string | null;
};

const STATUS_LABEL: Record<StatusAnuncio, string> = {
  rascunho: "Rascunho",
  ativo: "Ativo",
  pausado: "Pausado",
  encerrado: "Encerrado",
};

const STATUS_CLASS: Record<StatusAnuncio, string> = {
  rascunho: "bg-slate-100 text-slate-500",
  ativo: "bg-green-100 text-green-800",
  pausado: "bg-yellow-100 text-yellow-800",
  encerrado: "bg-gray-100 text-gray-500",
};

const TIPO_ANUNCIO_CLASS: Record<"classico" | "premium", string> = {
  classico: "bg-slate-100 text-slate-600",
  premium: "bg-amber-50 text-amber-700 border border-amber-200",
};

const ORIGEM_LABEL: Record<TipoOrigem, string> = {
  produto: "Produto",
  familia: "Família",
  importado: "Importado",
};

const ORIGEM_CLASS: Record<TipoOrigem, string> = {
  produto: "bg-blue-50 text-blue-700",
  familia: "bg-purple-50 text-purple-700",
  importado: "bg-orange-50 text-orange-700",
};

const formatarPreco = (valor: number | null) => {
  if (valor === null) return "—";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

const Ads = () => {
  const [anuncios, setAnuncios] = useState<AnuncioListagem[]>([]);
  const [filtrados, setFiltrados] = useState<AnuncioListagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<StatusAnuncio | "">("");

  useEffect(() => {
    carregarAnuncios();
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

  function aplicarFiltros(
    lista: AnuncioListagem[],
    texto: string,
    status: StatusAnuncio | "",
  ) {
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
  }

  const listaExibida = busca || filtroStatus ? filtrados : anuncios;

  const totalAtivos = anuncios.filter((a) => a.status_anuncio === "ativo").length;
  const totalPausados = anuncios.filter((a) => a.status_anuncio === "pausado").length;
  const totalEncerrados = anuncios.filter((a) => a.status_anuncio === "encerrado").length;

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Anúncios</h1>
        <p className="text-slate-500 mt-1">
          Gerencie seus anúncios e acompanhe estoque e preços em tempo real.
        </p>
      </header>

      {/* Stats */}
      {!carregando && anuncios.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total", valor: anuncios.length, cor: "text-slate-900", bg: "bg-slate-50 border-slate-100" },
            { label: "Ativos", valor: totalAtivos, cor: "text-green-700", bg: "bg-green-50 border-green-100" },
            { label: "Pausados", valor: totalPausados, cor: "text-yellow-700", bg: "bg-yellow-50 border-yellow-100" },
            { label: "Encerrados", valor: totalEncerrados, cor: "text-gray-500", bg: "bg-gray-50 border-gray-100" },
          ].map(({ label, valor, cor, bg }) => (
            <div key={label} className={`rounded-xl border px-4 py-3 ${bg}`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
              <p className={`text-2xl font-bold mt-0.5 ${cor}`}>{valor}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filtros e ações */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-4">
        <div className="flex flex-col md:flex-row gap-3 justify-between items-center">
          <div className="relative w-full md:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por título ou código MLB..."
              className="block w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400
                         focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
            />
          </div>

          <div className="flex w-full md:w-auto gap-2.5 items-center">
            <div className="relative flex-1 md:flex-none">
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value as StatusAnuncio | "")}
                className="appearance-none w-full md:w-40 pl-3 pr-8 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm
                           focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
              >
                <option value="">Todos os status</option>
                <option value="ativo">Ativos</option>
                <option value="pausado">Pausados</option>
                <option value="encerrado">Encerrados</option>
                <option value="rascunho">Rascunhos</option>
              </select>
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
                <svg className="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            <button
              onClick={sincronizarML}
              disabled={sincronizando}
              title="Sincronizar com Mercado Livre"
              className="flex items-center justify-center gap-2 bg-white border border-slate-200 text-slate-700 px-3.5 py-2.5 rounded-lg text-sm font-medium
                         hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`h-4 w-4 flex-shrink-0 ${sincronizando ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sincronizar ML</span>
            </button>

            <Link
              to="/anuncios/criar"
              className="flex items-center justify-center gap-2 bg-modamym-green text-white px-3.5 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-green-700 transition-all shadow-sm active:scale-95 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 flex-shrink-0" />
              <span className="hidden sm:inline">Cadastrar</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Anúncio</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Código ML</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Preço</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Qtd.</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Status</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {carregando ? (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <RefreshCw className="h-6 w-6 animate-spin" />
                      <span className="text-sm">Carregando anúncios...</span>
                    </div>
                  </td>
                </tr>
              ) : listaExibida.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-400">
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                        <Megaphone className="h-5 w-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-600">
                          {anuncios.length === 0
                            ? "Nenhum anúncio encontrado"
                            : "Nenhum resultado para os filtros aplicados"}
                        </p>
                        {anuncios.length === 0 && (
                          <p className="text-xs text-slate-400 mt-1">
                            Clique em <span className="font-medium">"Sincronizar ML"</span> para importar seus anúncios do Mercado Livre.
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                listaExibida.map((anuncio) => (
                  <tr
                    key={anuncio.id_anuncio}
                    className={`group hover:bg-slate-50/60 transition-colors ${
                      anuncio.status_anuncio === "encerrado" ? "opacity-55" : ""
                    }`}
                  >
                    {/* Anúncio */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 rounded-lg bg-slate-100 border border-slate-100 flex-shrink-0 overflow-hidden">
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
                              <Megaphone className="h-4 w-4 text-slate-300" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            className="text-sm font-semibold text-slate-900 truncate max-w-[220px] leading-snug"
                            title={anuncio.titulo_anuncio}
                          >
                            {anuncio.titulo_anuncio}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <span className={`inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded ${TIPO_ANUNCIO_CLASS[anuncio.tipo_anuncio]}`}>
                              {anuncio.tipo_anuncio === "premium" ? "★ Premium" : "Clássico"}
                            </span>
                            <span className={`inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded ${ORIGEM_CLASS[anuncio.tipo_origem_anuncio]}`}>
                              {ORIGEM_LABEL[anuncio.tipo_origem_anuncio]}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Código ML */}
                    <td className="px-5 py-4">
                      <span className="font-mono text-[11px] text-slate-500 bg-slate-50 border border-slate-100 px-2 py-1 rounded">
                        {anuncio.codigo_anuncio}
                      </span>
                    </td>

                    {/* Preço */}
                    <td className="px-5 py-4 text-right">
                      <span className="text-sm font-bold text-slate-900">
                        {formatarPreco(anuncio.preco_minimo)}
                      </span>
                    </td>

                    {/* Quantidade */}
                    <td className="px-5 py-4 text-center">
                      <span className={`text-sm font-semibold ${anuncio.quantidade_total === 0 ? "text-red-500" : "text-slate-700"}`}>
                        {anuncio.quantidade_total}
                        <span className="text-xs font-normal text-slate-400 ml-0.5">un.</span>
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_CLASS[anuncio.status_anuncio]}`}>
                          {STATUS_LABEL[anuncio.status_anuncio]}
                        </span>
                        {anuncio.quantidade_total === 0 && anuncio.status_anuncio === "pausado" && (
                          <span className="text-[10px] text-red-500 font-medium">Sem estoque</span>
                        )}
                      </div>
                    </td>

                    {/* Link ML */}
                    <td className="px-5 py-4 text-right">
                      {anuncio.permalink_anuncio ? (
                        <a
                          href={anuncio.permalink_anuncio}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-modamym-green transition-colors px-2 py-1 rounded hover:bg-green-50"
                          title="Ver no Mercado Livre"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span className="hidden md:inline">Ver no ML</span>
                        </a>
                      ) : (
                        <span className="text-slate-200">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {!carregando && listaExibida.length > 0 && (
          <div className="px-5 py-3.5 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Exibindo{" "}
              <span className="font-semibold text-slate-700">{listaExibida.length}</span>{" "}
              de{" "}
              <span className="font-semibold text-slate-700">{anuncios.length}</span>{" "}
              anúncio{anuncios.length !== 1 ? "s" : ""}
            </span>
            {(busca || filtroStatus) && (
              <button
                onClick={() => { setBusca(""); setFiltroStatus(""); }}
                className="text-xs text-slate-500 hover:text-slate-800 underline underline-offset-2 transition-colors"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Ads;

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Plus, ExternalLink } from "lucide-react";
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

const ORIGEM_LABEL: Record<TipoOrigem, string> = {
  produto: "Produto",
  familia: "Família",
  importado: "ML",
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
        `Sincronizado: ${data.inseridos} novos, ${data.atualizados} atualizados.`,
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

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">
          Gestão de Anúncios
        </h1>
        <p className="text-slate-500 mt-1">
          Gerencie seus anúncios e acompanhe estoque e preços em tempo real.
        </p>
      </header>

      {/* Filtros e ações */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
          <div className="relative w-full md:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg
                className="h-5 w-5 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por título ou ID (MLB...)"
              className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400
                         focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
            />
          </div>

          <div className="flex w-full md:w-auto gap-3 items-center">
            <div className="relative flex-1 md:flex-none">
              <select
                value={filtroStatus}
                onChange={(e) =>
                  setFiltroStatus(e.target.value as StatusAnuncio | "")
                }
                className="appearance-none w-full md:w-44 pl-3 pr-10 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm
                           focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
              >
                <option value="">Todos os status</option>
                <option value="ativo">Ativos</option>
                <option value="pausado">Pausados</option>
                <option value="encerrado">Encerrados</option>
                <option value="rascunho">Rascunhos</option>
              </select>
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <svg
                  className="h-4 w-4 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>

            <button
              onClick={sincronizarML}
              disabled={sincronizando}
              title="Sincronizar com Mercado Livre"
              className="flex items-center justify-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-slate-50 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw
                className={`h-4 w-4 ${sincronizando ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Sincronizar ML</span>
            </button>

            <Link
              to="/anuncios/criar"
              className="flex items-center justify-center gap-2 bg-modamym-green text-white px-4 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-green-700 transition-all shadow-sm active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Cadastrar</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Anúncio
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Código ML
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                  Preço
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                  Estoque
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                  Status
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {carregando ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-slate-400"
                  >
                    Carregando anúncios...
                  </td>
                </tr>
              ) : listaExibida.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-slate-400"
                  >
                    {anuncios.length === 0
                      ? "Nenhum anúncio encontrado. Clique em "Sincronizar ML" para importar."
                      : "Nenhum anúncio corresponde aos filtros aplicados."}
                  </td>
                </tr>
              ) : (
                listaExibida.map((anuncio) => (
                  <tr
                    key={anuncio.id_anuncio}
                    className={`hover:bg-slate-50/50 transition-colors ${
                      anuncio.status_anuncio === "encerrado" ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="max-w-xs md:max-w-sm">
                        <h3
                          className="text-sm font-semibold text-slate-900 truncate"
                          title={anuncio.titulo_anuncio}
                        >
                          {anuncio.titulo_anuncio}
                        </h3>
                        <span
                          className={`inline-block text-[10px] font-medium px-1.5 py-0.5 rounded mt-1 ${
                            anuncio.tipo_origem_anuncio === "importado"
                              ? "bg-yellow-50 text-yellow-700"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          {ORIGEM_LABEL[anuncio.tipo_origem_anuncio]}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-mono text-[12px] text-slate-500 bg-slate-50 px-2 py-1 rounded">
                        {anuncio.codigo_anuncio}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-bold text-slate-900">
                        {formatarPreco(anuncio.preco_minimo)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span
                        className={`text-sm font-medium ${
                          anuncio.quantidade_total === 0
                            ? "text-red-500 font-bold"
                            : "text-slate-600"
                        }`}
                      >
                        {anuncio.quantidade_total} unid.
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            STATUS_CLASS[anuncio.status_anuncio]
                          }`}
                        >
                          {STATUS_LABEL[anuncio.status_anuncio]}
                        </span>
                        {anuncio.quantidade_total === 0 &&
                          anuncio.status_anuncio === "pausado" && (
                            <span className="text-[10px] text-red-600 font-medium">
                              Sem estoque
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {anuncio.permalink_anuncio && (
                        <a
                          href={anuncio.permalink_anuncio}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-400 hover:text-modamym-green hover:bg-green-50 rounded-lg transition-all inline-flex"
                          title="Ver no Mercado Livre"
                        >
                          <ExternalLink className="h-5 w-5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex justify-between items-center">
          <span className="text-sm text-slate-500 font-medium">
            Total:{" "}
            <span className="text-slate-900 font-bold">
              {listaExibida.length}
            </span>{" "}
            anúncio{listaExibida.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </div>
  );
};

export default Ads;

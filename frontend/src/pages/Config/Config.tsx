import { Eye, EyeOff, FileText, KeyRound, Link2, Link2Off, Road } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";

type StatusML = "desconectado" | "conectado" | "erro";

type ConfiguracaoSistema = {
  cnpj: string | null;
  caminhoCertificado: string | null;
  senhaCertificadoConfigurada: boolean;
  mercadoLivre: {
    status: StatusML;
    idUsuario: number | null;
    dataExpiracao: string | null;
  };
};

const buscarConfiguracoes = async (): Promise<ConfiguracaoSistema> => {
  const res = await fetch("/api/configuracoes/", { credentials: "include" });
  if (!res.ok) throw new Error("Erro ao carregar configurações");
  return res.json();
};

const Config = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [cnpj, setCnpj] = useState("");
  const [caminhoCertificado, setCaminhoCertificado] = useState("");
  const [senhaCertificado, setSenhaCertificado] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [salvandoFiscal, setSalvandoFiscal] = useState(false);

  const [statusML, setStatusML] = useState<StatusML>("desconectado");
  const [idUsuarioML, setIdUsuarioML] = useState<number | null>(null);
  const [dataExpiracaoML, setDataExpiracaoML] = useState<string | null>(null);
  const [conectandoML, setConectandoML] = useState(false);
  const [desconectandoML, setDesconectandoML] = useState(false);

  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    carregarConfiguracoes();
  }, []);

  useEffect(() => {
    const resultado = searchParams.get("ml");
    if (resultado === "conectado") {
      toast.success("Mercado Livre conectado com sucesso!");
      setSearchParams({}, { replace: true });
      carregarConfiguracoes();
    } else if (resultado === "erro") {
      toast.error("Falha ao conectar com o Mercado Livre.");
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  async function carregarConfiguracoes() {
    try {
      setCarregando(true);
      const dados = await buscarConfiguracoes();
      setCnpj(dados.cnpj ?? "");
      setCaminhoCertificado(dados.caminhoCertificado ?? "");
      setStatusML(dados.mercadoLivre.status);
      setIdUsuarioML(dados.mercadoLivre.idUsuario);
      setDataExpiracaoML(dados.mercadoLivre.dataExpiracao);
    } catch {
      toast.error("Erro ao carregar configurações.");
    } finally {
      setCarregando(false);
    }
  }

  async function salvarFiscal(e: React.FormEvent) {
    e.preventDefault();
    setSalvandoFiscal(true);

    try {
      const body: Record<string, string | null> = {
        cnpj: cnpj.replace(/\D/g, "") || null,
        caminhoCertificado: caminhoCertificado.trim() || null,
      };

      if (senhaCertificado.trim()) {
        body.senhaCertificado = senhaCertificado;
      }

      const res = await fetch("/api/configuracoes/salvar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Erro ao salvar configurações.");
        return;
      }

      toast.success("Configurações fiscais salvas!");
      setSenhaCertificado("");
    } catch {
      toast.error("Erro ao salvar configurações.");
    } finally {
      setSalvandoFiscal(false);
    }
  }

  async function conectarML() {
    setConectandoML(true);
    try {
      const res = await fetch("/api/anuncios/autorizacao", {
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok || !data.urlAutorizacao) {
        toast.error(data.error || "Erro ao gerar URL de autorização.");
        return;
      }

      window.location.href = data.urlAutorizacao;
    } catch {
      toast.error("Erro ao conectar com o Mercado Livre.");
      setConectandoML(false);
    }
  }

  async function desconectarML() {
    setDesconectandoML(true);
    try {
      const res = await fetch("/api/configuracoes/mercado-livre/desconectar", {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        toast.error("Erro ao desconectar.");
        return;
      }

      toast.success("Mercado Livre desconectado.");
      setStatusML("desconectado");
      setIdUsuarioML(null);
      setDataExpiracaoML(null);
    } catch {
      toast.error("Erro ao desconectar.");
    } finally {
      setDesconectandoML(false);
    }
  }

  const formatarCnpj = (valor: string) => {
    const nums = valor.replace(/\D/g, "").slice(0, 14);
    return nums
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  };

  const badgeML = {
    conectado: "bg-green-100 text-green-800",
    desconectado: "bg-slate-100 text-slate-500",
    erro: "bg-red-100 text-red-700",
  }[statusML];

  const labelML = {
    conectado: "Conectado",
    desconectado: "Desconectado",
    erro: "Erro de autenticação",
  }[statusML];

  if (carregando) {
    return (
      <div className="px-4 py-6 md:p-8 flex-1 w-full mx-auto max-w-7xl">
        <div className="flex items-center justify-center h-40 text-slate-400 text-sm">
          Carregando configurações...
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Configurações</h1>
        <p className="text-slate-500 mt-1">
          Gerencie integrações e parâmetros do sistema.
        </p>
      </header>

      {/* Mercado Livre */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Link2 size={18} className="text-modamym-green" />
              Integração — Mercado Livre
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              OAuth 2.0 — as credenciais de acesso (Client ID e Secret) são
              configuradas no arquivo <code className="bg-slate-100 px-1 rounded text-xs">.env</code> do servidor.
            </p>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold flex-shrink-0 ${badgeML}`}
          >
            {labelML}
          </span>
        </div>

        {statusML === "conectado" && (idUsuarioML || dataExpiracaoML) && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {idUsuarioML && (
              <div className="bg-slate-50 rounded-lg px-4 py-3">
                <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">
                  Seller ID
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5 font-mono">
                  {idUsuarioML}
                </p>
              </div>
            )}
            {dataExpiracaoML && (
              <div className="bg-slate-50 rounded-lg px-4 py-3">
                <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">
                  Token válido até
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">
                  {new Date(dataExpiracaoML).toLocaleString("pt-BR")}
                </p>
              </div>
            )}
          </div>
        )}

        {statusML === "erro" && (
          <p className="mt-3 text-sm text-red-600 bg-red-50 rounded-lg px-4 py-2.5">
            O token de acesso está inválido ou expirou. Reconecte para restaurar a integração.
          </p>
        )}

        <div className="mt-5 flex gap-3">
          {statusML !== "conectado" ? (
            <button
              onClick={conectarML}
              disabled={conectandoML}
              className="flex items-center gap-2 bg-modamym-green text-white px-5 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-green-700 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Link2 size={16} />
              {conectandoML ? "Redirecionando..." : "Conectar ao Mercado Livre"}
            </button>
          ) : (
            <button
              onClick={desconectarML}
              disabled={desconectandoML}
              className="flex items-center gap-2 bg-white text-red-600 border border-red-200 px-5 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-red-50 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Link2Off size={16} />
              {desconectandoML ? "Desconectando..." : "Desconectar"}
            </button>
          )}
        </div>
      </section>

      {/* Configurações Fiscais */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-5">
          <FileText size={18} className="text-slate-500" />
          Configurações Fiscais (Sefaz / NF-e)
        </h2>

        <form onSubmit={salvarFiscal} className="flex flex-col gap-5">
          {/* CNPJ */}
          <div className="flex flex-col gap-1">
            <label htmlFor="cnpj" className="text-sm font-medium text-slate-700">
              CNPJ da empresa
            </label>
            <input
              id="cnpj"
              value={cnpj}
              onChange={(e) => setCnpj(formatarCnpj(e.target.value))}
              type="text"
              placeholder="00.000.000/0000-00"
              maxLength={18}
              className="w-full max-w-sm px-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm
                         placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
            />
          </div>

          {/* Caminho do certificado */}
          <div className="flex flex-col gap-1">
            <label htmlFor="caminho-cert" className="text-sm font-medium text-slate-700">
              Caminho do certificado A1 (.pfx)
            </label>
            <div className="relative max-w-lg">
              <Road
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="caminho-cert"
                value={caminhoCertificado}
                onChange={(e) => setCaminhoCertificado(e.target.value)}
                type="text"
                placeholder="/run/secrets/modamym.pfx"
                autoComplete="off"
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm
                           placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
              />
            </div>
          </div>

          {/* Senha do certificado */}
          <div className="flex flex-col gap-1">
            <label htmlFor="senha-cert" className="text-sm font-medium text-slate-700">
              Senha do certificado
              <span className="text-slate-400 font-normal ml-1.5">(deixe em branco para manter a atual)</span>
            </label>
            <div className="relative max-w-sm">
              <KeyRound
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="senha-cert"
                value={senhaCertificado}
                onChange={(e) => setSenhaCertificado(e.target.value)}
                type={mostrarSenha ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="new-password"
                className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm
                           placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha(!mostrarSenha)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              >
                {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={salvandoFiscal}
              className="bg-modamym-navy text-white px-6 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-slate-800 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {salvandoFiscal ? "Salvando..." : "Salvar configurações fiscais"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default Config;

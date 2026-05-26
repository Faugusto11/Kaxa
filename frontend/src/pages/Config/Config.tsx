import { Link2, Link2Off } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";

type StatusML = "desconectado" | "conectado" | "erro";

type ConfiguracaoSistema = {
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
      setStatusML(dados.mercadoLivre.status);
      setIdUsuarioML(dados.mercadoLivre.idUsuario);
      setDataExpiracaoML(dados.mercadoLivre.dataExpiracao);
    } catch {
      toast.error("Erro ao carregar configurações.");
    } finally {
      setCarregando(false);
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

      <section className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Link2 size={18} className="text-modamym-green" />
              Integração — Mercado Livre
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              OAuth 2.0 — as credenciais de acesso (Client ID e Secret) são
              configuradas no arquivo{" "}
              <code className="bg-slate-100 px-1 rounded text-xs">.env</code>{" "}
              do servidor.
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
            O token de acesso está inválido ou expirou. Reconecte para restaurar
            a integração.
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
    </div>
  );
};

export default Config;

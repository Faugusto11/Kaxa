import { Link, LinkBreak, Key, Eye, EyeSlash, LockKey, Copy, ShieldCheck } from "@phosphor-icons/react";
import { Redacted } from "@/Context/DemoModeContext";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";

type StatusML = "desconectado" | "conectado" | "erro";

type ConfiguracaoSistema = {
  mercadoLivre: {
    status: StatusML;
    idUsuario: number | null;
    dataExpiracao: string | null;
  };
  modoHomologacaoML: boolean;
};

type CredenciaisML = {
  clientId: string | null;
  clientSecretConfigurado: boolean;
  redirectUri: string | null;
};

const buscarConfiguracoes = async (): Promise<ConfiguracaoSistema> => {
  const res = await fetch("/api/configuracoes/", { credentials: "include" });
  if (!res.ok) throw new Error("Erro ao carregar configurações");
  return res.json();
};

const buscarCredenciaisML = async (): Promise<CredenciaisML> => {
  const res = await fetch("/api/configuracoes/mercado-livre/credenciais", { credentials: "include" });
  if (!res.ok) throw new Error("Erro ao carregar credenciais");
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
  const [modoHomologacao, setModoHomologacao] = useState(false);
  const [salvandoHomologacao, setSalvandoHomologacao] = useState(false);

  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [clientSecretConfigurado, setClientSecretConfigurado] = useState(false);
  const [redirectUri, setRedirectUri] = useState("");
  const [salvandoCredenciais, setSalvandoCredenciais] = useState(false);
  const [mostrarClientId, setMostrarClientId] = useState(false);
  const [mostrarClientSecret, setMostrarClientSecret] = useState(false);

  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarSenhaAtual, setMostrarSenhaAtual] = useState(false);
  const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [codigoRecuperacao, setCodigoRecuperacao] = useState<string | null>(null);

  const fetchingRef = useRef(false);

  // O OAuth só pode começar com as três credenciais já gravadas no banco.
  const credenciaisMLOk = clientId.trim() !== "" && clientSecretConfigurado && redirectUri.trim() !== "";

  const carregarConfiguracoes = async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      setCarregando(true);
      const [dados, credenciais] = await Promise.all([
        buscarConfiguracoes(),
        buscarCredenciaisML(),
      ]);
      setStatusML(dados.mercadoLivre.status);
      setIdUsuarioML(dados.mercadoLivre.idUsuario);
      setDataExpiracaoML(dados.mercadoLivre.dataExpiracao);
      setModoHomologacao(dados.modoHomologacaoML === true);
      setClientId(credenciais.clientId ?? "");
      setClientSecretConfigurado(credenciais.clientSecretConfigurado);
      setRedirectUri(credenciais.redirectUri ?? "");
    } catch {
      toast.error("Erro ao carregar configurações.");
    } finally {
      setCarregando(false);
      fetchingRef.current = false;
    }
  };

  useEffect(() => {
    carregarConfiguracoes(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const alternarModoHomologacao = async (ativo: boolean) => {
    setSalvandoHomologacao(true);
    try {
      const res = await fetch("/api/configuracoes/mercado-livre/homologacao", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ativo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao alterar o modo homologação.");

      setModoHomologacao(ativo);
      toast.success(data.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao alterar o modo homologação.");
    } finally {
      setSalvandoHomologacao(false);
    }
  };

  useEffect(() => {
    const resultado = searchParams.get("ml");
    if (resultado === "conectado") {
      toast.success("Mercado Livre conectado com sucesso!");
      setSearchParams({}, { replace: true });
      carregarConfiguracoes(); // eslint-disable-line react-hooks/set-state-in-effect
    } else if (resultado === "erro") {
      toast.error("Falha ao conectar com o Mercado Livre.");
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  async function salvarCredenciais(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId.trim() || (!clientSecret.trim() && !clientSecretConfigurado)) {
      toast.error("Preencha o Client ID e o Client Secret.");
      return;
    }
    if (!redirectUri.trim()) {
      toast.error("Preencha a Redirect URI.");
      return;
    }
    setSalvandoCredenciais(true);
    try {
      const res = await fetch("/api/configuracoes/mercado-livre/credenciais", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
          redirectUri: redirectUri.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Erro ao salvar credenciais.");
        return;
      }
      toast.success("Credenciais salvas.");
      setClientSecret("");
      setClientSecretConfigurado(true);
    } catch {
      toast.error("Erro ao salvar credenciais.");
    } finally {
      setSalvandoCredenciais(false);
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

  async function handleAlterarSenha(e: React.FormEvent) {
    e.preventDefault();
    if (novaSenha !== confirmarSenha) {
      toast.error("A confirmação da senha não confere.");
      return;
    }
    if (novaSenha.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    setSalvandoSenha(true);
    try {
      const res = await fetch("/api/configuracoes/senha", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senhaAtual, novaSenha }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao alterar senha.");
        return;
      }
      toast.success("Senha alterada com sucesso.");
      setCodigoRecuperacao(data.codigoRecuperacao ?? null);
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarSenha("");
    } catch {
      toast.error("Erro ao alterar senha.");
    } finally {
      setSalvandoSenha(false);
    }
  }

  const badgeML = {
    conectado: "bg-primary/15 text-primary",
    desconectado: "bg-muted text-muted-foreground",
    erro: "bg-destructive/15 text-destructive",
  }[statusML];

  const labelML = {
    conectado: "Conectado",
    desconectado: "Desconectado",
    erro: "Erro de autenticação",
  }[statusML];

  if (carregando) {
    return (
      <div className="px-4 py-6 md:p-8 flex-1 w-full mx-auto max-w-7xl">
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          Carregando configurações...
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl space-y-6">

      <section className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
          <Key size={18} className="text-modamym-green" />
          Credenciais — Mercado Livre
        </h2>
        <p className="text-sm text-muted-foreground mb-5">
          Client ID e Client Secret do app registrado no{" "}
          <span className="font-medium text-foreground">Mercado Livre Developers</span>.
          O Secret é armazenado criptografado.
        </p>
        <form onSubmit={salvarCredenciais} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Client ID
              </label>
              <div className="flex items-center bg-muted border border-border rounded-lg focus-within:ring-2 focus-within:ring-modamym-green/40 focus-within:border-modamym-green">
                <input
                  type={mostrarClientId ? "text" : "password"}
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="Ex: 123456789"
                  className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setMostrarClientId((v) => !v)}
                  className="px-2.5 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                  tabIndex={-1}
                >
                  {mostrarClientId ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Client Secret
                {clientSecretConfigurado && (
                  <span className="ml-2 normal-case font-normal text-primary">(já configurado)</span>
                )}
              </label>
              <div className="flex items-center bg-muted border border-border rounded-lg focus-within:ring-2 focus-within:ring-modamym-green/40 focus-within:border-modamym-green">
                <input
                  type={mostrarClientSecret ? "text" : "password"}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={clientSecretConfigurado ? "Deixe em branco para manter o atual" : "Cole o Client Secret aqui"}
                  className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setMostrarClientSecret((v) => !v)}
                  className="px-2.5 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                  tabIndex={-1}
                >
                  {mostrarClientSecret ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Redirect URI
            </label>
            <input
              type="text"
              value={redirectUri}
              onChange={(e) => setRedirectUri(e.target.value)}
              placeholder="Ex: https://dev.modamym.com.br/api/anuncios/callback"
              className="w-full bg-muted border border-border rounded-lg px-3 py-2.5 text-sm text-foreground
                         placeholder:text-muted-foreground focus:outline-none focus:ring-2
                         focus:ring-modamym-green/40 focus:border-modamym-green"
            />
            <p className="text-xs text-muted-foreground">
              Deve ser exatamente a mesma URL cadastrada no app do Mercado Livre Developers.
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={salvandoCredenciais}
              className="bg-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-primary/90 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {salvandoCredenciais ? "Salvando..." : "Salvar credenciais"}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-card rounded-xl shadow-sm border border-border p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Link size={18} className="text-modamym-green" />
              Integração — Mercado Livre
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              OAuth 2.0 — autorize o acesso à conta do vendedor após configurar
              as credenciais acima.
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
              <div className="bg-muted rounded-lg px-4 py-3">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  Seller ID
                </p>
                <p className="text-sm font-semibold text-foreground mt-0.5 font-mono">
                  <Redacted>{idUsuarioML}</Redacted>
                </p>
              </div>
            )}
            {dataExpiracaoML && (
              <div className="bg-muted rounded-lg px-4 py-3">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  Token válido até
                </p>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {new Date(dataExpiracaoML).toLocaleString("pt-BR")}
                </p>
              </div>
            )}
          </div>
        )}

        {statusML === "erro" && (
          <p className="mt-3 text-sm text-destructive bg-destructive/10 rounded-lg px-4 py-2.5">
            O token de acesso está inválido ou expirou. Reconecte para restaurar
            a integração.
          </p>
        )}

        <div className="mt-5 flex gap-3">
          {statusML !== "conectado" ? (
            <div className="flex flex-col gap-1.5">
              <button
                onClick={conectarML}
                disabled={conectandoML || !credenciaisMLOk}
                title={!credenciaisMLOk ? "Configure e salve o Client ID, o Client Secret e a Redirect URI primeiro" : undefined}
                className="flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm font-semibold
                           hover:bg-primary/90 transition-all shadow-sm active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Link size={16} />
                {conectandoML ? "Redirecionando..." : "Conectar ao Mercado Livre"}
              </button>
              {!credenciaisMLOk && (
                <p className="text-xs text-muted-foreground">
                  Configure e salve as credenciais acima para habilitar.
                </p>
              )}
            </div>
          ) : (
            <button
              onClick={desconectarML}
              disabled={desconectandoML}
              className="flex items-center gap-2 bg-card text-destructive border border-destructive/30 px-5 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-destructive/10 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <LinkBreak size={16} />
              {desconectandoML ? "Desconectando..." : "Desconectar"}
            </button>
          )}
        </div>
      </section>

      {/* Modo homologação */}
      <section className="bg-card rounded-xl shadow-sm border border-border p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Link size={18} className="text-modamym-green" />
              Modo Homologação
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Com ele ligado, criar um anúncio não publica: o sistema manda o mesmo conteúdo ao Mercado
              Livre apenas para validação, que responde se passaria ou aponta os erros. Nada é criado no
              Mercado Livre nem no sistema.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={modoHomologacao}
            disabled={salvandoHomologacao || carregando}
            onClick={() => alternarModoHomologacao(!modoHomologacao)}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${modoHomologacao ? "bg-modamym-green" : "bg-muted-foreground/30"}`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${modoHomologacao ? "translate-x-6" : "translate-x-1"}`}
            />
          </button>
        </div>

        <div className="mt-4 bg-muted rounded-lg px-4 py-3 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground mb-1">O que ele não cobre</p>
          <p>
            O Mercado Livre não tem ambiente de testes: só a criação pode ser validada sem publicar.
            Editar e pausar/reativar anúncios existentes continuam valendo de verdade, e as imagens
            enviadas na configuração do anúncio sobem para a sua conta antes da validação.
          </p>
        </div>
      </section>

      {/* Alterar senha */}
      <section className="bg-card rounded-xl shadow-sm border border-border p-6">
        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
          <LockKey size={18} className="text-modamym-green" />
          Alterar Senha
        </h2>
        <p className="text-sm text-muted-foreground mb-5">
          Confirme a senha atual antes de definir a nova.
        </p>
        <form onSubmit={handleAlterarSenha} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Senha atual</label>
              <div className="flex items-center bg-muted border border-border rounded-lg focus-within:ring-2 focus-within:ring-modamym-green/40 focus-within:border-modamym-green">
                <input
                  type={mostrarSenhaAtual ? "text" : "password"}
                  value={senhaAtual}
                  onChange={(e) => setSenhaAtual(e.target.value)}
                  placeholder="••••••••"
                  className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  required
                />
                <button type="button" onClick={() => setMostrarSenhaAtual((v) => !v)} className="px-2.5 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0" tabIndex={-1}>
                  {mostrarSenhaAtual ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nova senha</label>
              <div className="flex items-center bg-muted border border-border rounded-lg focus-within:ring-2 focus-within:ring-modamym-green/40 focus-within:border-modamym-green">
                <input
                  type={mostrarNovaSenha ? "text" : "password"}
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  required
                />
                <button type="button" onClick={() => setMostrarNovaSenha((v) => !v)} className="px-2.5 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0" tabIndex={-1}>
                  {mostrarNovaSenha ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Confirmar nova senha</label>
              <div className={`flex items-center bg-muted border rounded-lg focus-within:ring-2 focus-within:ring-modamym-green/40 focus-within:border-modamym-green ${
                confirmarSenha && novaSenha !== confirmarSenha ? "border-destructive" : "border-border"
              }`}>
                <input
                  type="password"
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  required
                />
              </div>
              {confirmarSenha && novaSenha !== confirmarSenha && (
                <p className="text-xs text-destructive">As senhas não conferem.</p>
              )}
            </div>
          </div>

          {codigoRecuperacao && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <ShieldCheck className="h-4 w-4" />
                Novo código de recuperação
              </div>
              <p className="text-xs text-muted-foreground">
                Guarde este código em local seguro. Ele é exibido apenas agora e substitui o anterior.
                Use-o para recuperar o acesso caso esqueça a senha.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 select-all rounded-md bg-background border border-border px-3 py-2 font-mono text-sm tracking-wider">
                  {codigoRecuperacao}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(codigoRecuperacao);
                    toast.success("Código copiado.");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-muted transition-colors"
                >
                  <Copy className="h-4 w-4" />
                  Copiar
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={salvandoSenha || (!!confirmarSenha && novaSenha !== confirmarSenha)}
              className="bg-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm font-semibold
                         hover:bg-primary/90 transition-all shadow-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {salvandoSenha ? "Salvando..." : "Alterar senha"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default Config;

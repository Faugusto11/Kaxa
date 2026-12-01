import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowSquareOut,
  CheckCircle,
  Confetti,
  Eye,
  EyeSlash,
  Link as LinkIcon,
  Megaphone,
  ShoppingBag,
  Storefront,
} from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { soDigitos } from "@/lib/numeros";

const STORAGE_KEY = "onboarding_ml_dispensado";
const EVER_CONNECTED_KEY = "onboarding_ml_ever_connected";

const PASSOS = ["Boas-vindas", "Criar aplicação", "Credenciais", "Autorizar"] as const;

export function OnboardingML() {
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState(0);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [clientSecretConfigurado, setClientSecretConfigurado] = useState(false);
  const [redirectUri, setRedirectUri] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [conectando, setConectando] = useState(false);
  const [mostrarClientId, setMostrarClientId] = useState(false);
  const [mostrarClientSecret, setMostrarClientSecret] = useState(false);

  const fetchingRef = useRef(false);

  const verificarEstado = async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const [resConfig, resCred] = await Promise.all([
        fetch("/api/configuracoes/", { credentials: "include" }),
        fetch("/api/configuracoes/mercado-livre/credenciais", { credentials: "include" }),
      ]);
      if (!resConfig.ok || !resCred.ok) return;
      const config = await resConfig.json();
      const cred = await resCred.json();

      if (config.mercadoLivre.status === "conectado") {
        localStorage.setItem(EVER_CONNECTED_KEY, "1");
        return;
      }

      // OAuth não está conectado. Respeita o dismiss do usuário: uma vez
      // dispensado, não reabrir automaticamente. A reconfiguração das
      // credenciais permanece disponível na página de Configurações.
      if (localStorage.getItem(STORAGE_KEY)) return;

      setClientId(cred.clientId ?? "");
      setClientSecretConfigurado(cred.clientSecretConfigurado);
      setRedirectUri(cred.redirectUri ?? "");

      if (cred.clientId && cred.clientSecretConfigurado && cred.redirectUri) {
        setPasso(3);
      } else if (cred.clientId) {
        setPasso(2);
      } else {
        setPasso(0);
      }

      setAberto(true);
    } catch {
      // silencioso — não bloquear a home por falha de onboarding
    } finally {
      fetchingRef.current = false;
    }
  };

  useEffect(() => {
    verificarEstado(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  function dispensar() {
    localStorage.setItem(STORAGE_KEY, "1");
    setAberto(false);
  }

  async function salvarCredenciais() {
    if (!clientId.trim() || (!clientSecret.trim() && !clientSecretConfigurado)) {
      toast.error("Preencha o Client ID e o Client Secret.");
      return;
    }
    if (!redirectUri.trim()) {
      toast.error("Preencha a Redirect URI.");
      return;
    }
    setSalvando(true);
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
      setPasso(3);
    } catch {
      toast.error("Erro ao salvar credenciais.");
    } finally {
      setSalvando(false);
    }
  }

  async function conectarML() {
    setConectando(true);
    try {
      const res = await fetch("/api/anuncios/autorizacao", { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.urlAutorizacao) {
        toast.error(data.error || "Erro ao gerar URL de autorização.");
        setConectando(false);
        return;
      }
      dispensar();
      window.location.href = data.urlAutorizacao;
    } catch {
      toast.error("Erro ao conectar com o Mercado Livre.");
      setConectando(false);
    }
  }

  const credenciaisOk = clientId.trim() !== "" && clientSecretConfigurado && redirectUri.trim() !== "";

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!v) dispensar(); }}>
      <DialogContent
        showCloseButton={false}
        tamanho="medio" className="rounded-2xl p-0 overflow-hidden gap-0"
      >
        {/* Barra de progresso */}
        <div className="flex h-1.5 shrink-0 bg-muted">
          {PASSOS.map((_, i) => (
            <div
              key={i}
              className={`flex-1 transition-colors duration-300 ${i <= passo ? "bg-kaxa-green" : ""}`}
            />
          ))}
        </div>

        <div className="p-6 space-y-5">
          {/* Indicador de passos */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {PASSOS.map((label, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span
                  className={`text-xs font-semibold transition-colors flex items-center gap-1 ${
                    i === passo
                      ? "text-kaxa-green"
                      : i < passo
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {i < passo && <CheckCircle size={13} weight="fill" />}
                  {label}
                </span>
                {i < PASSOS.length - 1 && (
                  <span className="text-muted-foreground/40 text-xs">›</span>
                )}
              </div>
            ))}
          </div>

          {/* === PASSO 0: Boas-vindas === */}
          {passo === 0 && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg">Bem-vindo ao Kaxa</DialogTitle>
                <DialogDescription>
                  Para usar os módulos de anúncios e vendas, você precisa conectar
                  sua conta do Mercado Livre. O processo leva menos de 5 minutos.
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { icon: Megaphone, label: "Gerencie anúncios" },
                  { icon: ShoppingBag, label: "Acompanhe vendas" },
                  { icon: Storefront, label: "Sincronize estoque" },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="rounded-xl bg-muted p-4 flex flex-col items-center gap-2">
                    <Icon size={22} className="text-kaxa-green" />
                    <span className="text-xs text-muted-foreground leading-tight">{label}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* === PASSO 1: Criar aplicação ML === */}
          {passo === 1 && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg">Criar aplicação no Mercado Livre</DialogTitle>
                <DialogDescription>
                  Registre uma aplicação no portal de desenvolvedores para obter
                  o <strong className="text-foreground">Client ID</strong> e o{" "}
                  <strong className="text-foreground">Client Secret</strong>.
                </DialogDescription>
              </DialogHeader>

              <ol className="space-y-2.5">
                {[
                  "Acesse o portal de desenvolvedores pelo link abaixo.",
                  "Faça login com sua conta do Mercado Livre e crie uma nova aplicação.",
                  'Em "Redirect URI", adicione a URL do backend seguida de /api/anuncios/callback.',
                  "Copie o Client ID e o Client Secret gerados.",
                ].map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-kaxa-green/15 text-kaxa-green text-xs font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="text-sm text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ol>

              <a
                href="https://developers.mercadolivre.com.br/pt_br/registre-se-e-crie-sua-aplicacao"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-kaxa-green hover:underline"
              >
                Abrir portal de desenvolvedores
                <ArrowSquareOut size={15} />
              </a>
            </>
          )}

          {/* === PASSO 2: Credenciais === */}
          {passo === 2 && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg">Inserir credenciais</DialogTitle>
                <DialogDescription>
                  Cole o Client ID e o Client Secret da aplicação criada.
                  O Secret é armazenado criptografado.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Client ID
                  </label>
                  <div className="flex items-center bg-background border border-borda-campo rounded-lg focus-within:ring-2 focus-within:ring-kaxa-green/40 focus-within:border-kaxa-green">
                    <input
                      type={mostrarClientId ? "text" : "password"}
                      value={clientId}
                      onChange={(e) => setClientId(soDigitos(e.target.value, 30))}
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
                  <div className="flex items-center bg-background border border-borda-campo rounded-lg focus-within:ring-2 focus-within:ring-kaxa-green/40 focus-within:border-kaxa-green">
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
                               focus:ring-kaxa-green/40 focus:border-kaxa-green"
                  />
                  <p className="text-xs text-muted-foreground">
                    A mesma URL de redirecionamento cadastrada na aplicação do Mercado Livre.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* === PASSO 3: Autorizar OAuth === */}
          {passo === 3 && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg">Autorizar acesso OAuth</DialogTitle>
                <DialogDescription>
                  Clique no botão abaixo para ser redirecionado ao Mercado Livre.
                  Faça login e autorize o acesso à sua conta de vendedor.
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-xl bg-muted p-4 flex items-start gap-3">
                <LinkIcon size={18} className="text-kaxa-green flex-shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground">
                  Você será redirecionado ao Mercado Livre e voltará automaticamente
                  após a autorização.
                </span>
              </div>

              {!credenciaisOk && (
                <p className="text-xs text-warning-foreground bg-warning rounded-lg px-3 py-2">
                  Configure e salve as credenciais primeiro (passo anterior).
                </p>
              )}
            </>
          )}
        </div>

        {/* Footer com navegação */}
        <DialogFooter className="px-6 pb-6 pt-0 flex-row justify-between items-center">
          <button
            onClick={dispensar}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Fazer depois
          </button>

          <div className="flex gap-2">
            {passo > 0 && (
              <Button variant="outline" onClick={() => setPasso((p) => p - 1)}>
                Voltar
              </Button>
            )}

            {passo === 0 && (
              <Button onClick={() => setPasso(1)}>
                Começar configuração
              </Button>
            )}

            {passo === 1 && (
              <Button onClick={() => setPasso(2)}>
                Já tenho as credenciais
              </Button>
            )}

            {passo === 2 && (
              <Button
                onClick={salvarCredenciais}
                disabled={salvando || !clientId.trim() || !redirectUri.trim() || (!clientSecret.trim() && !clientSecretConfigurado)}
              >
                {salvando ? "Salvando..." : "Salvar e continuar"}
              </Button>
            )}

            {passo === 3 && (
              <Button
                onClick={conectarML}
                disabled={conectando || !credenciaisOk}
                className="flex items-center gap-2"
              >
                <Confetti size={16} />
                {conectando ? "Redirecionando..." : "Conectar ao Mercado Livre"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

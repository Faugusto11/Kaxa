import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Key, Plus, Prohibit, ShieldCheck, Trash, Warning } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CLASSE_CAMPO, CLASSE_ROTULO } from "@/components/ui/form-styles";

// Tokens de integração externa (#46): o sistema concedendo acesso a algo de fora (vitrine, cliente
// de IA via MCP). É o sentido oposto do card do Mercado Livre, por isso fica numa seção à parte.

const DOMINIOS = [
  { chave: "produtos", label: "Produtos" },
  { chave: "categorias", label: "Categorias" },
  { chave: "familias", label: "Famílias" },
  { chave: "anuncios", label: "Anúncios" },
  { chave: "promocoes", label: "Campanhas" },
  { chave: "vendas", label: "Vendas" },
  { chave: "financeiro", label: "Financeiro" },
] as const;

type Dominio = (typeof DOMINIOS)[number]["chave"];
type Nivel = "nenhum" | "leitura" | "escrita";
type Escopo = Record<Dominio, Nivel>;

type TokenIntegracao = {
  id: number;
  nome: string;
  prefixo: string;
  escopo: Escopo;
  situacao: "ativo" | "expirado" | "revogado";
  criadoEm: string;
  expiraEm: string | null;
  revogadoEm: string | null;
  ultimoUsoEm: string | null;
};

const NIVEIS: { chave: Nivel; label: string }[] = [
  { chave: "nenhum", label: "Nenhum" },
  { chave: "leitura", label: "Leitura" },
  { chave: "escrita", label: "Escrita" },
];

const VALIDADES = [
  { valor: "30", label: "30 dias" },
  { valor: "90", label: "90 dias" },
  { valor: "365", label: "1 ano" },
  { valor: "", label: "Sem validade" },
];

const ESCOPO_INICIAL = Object.fromEntries(DOMINIOS.map((d) => [d.chave, "nenhum"])) as Escopo;

const BADGE_SITUACAO = {
  ativo: { classe: "bg-primary/15 text-primary dark:bg-primary/40 dark:text-primary-foreground", label: "Ativo" },
  expirado: { classe: "bg-warning text-warning-foreground", label: "Expirado" },
  revogado: { classe: "bg-muted text-muted-foreground", label: "Revogado" },
};

const formatarData = (data: string | null) => (data ? new Date(data).toLocaleDateString("pt-BR") : null);

const resumoEscopo = (escopo: Escopo) => {
  const partes = DOMINIOS.filter((d) => escopo[d.chave] !== "nenhum").map(
    (d) => `${d.label}${escopo[d.chave] === "escrita" ? " (escrita)" : ""}`,
  );
  return partes.length > 0 ? partes.join(", ") : "Sem acesso";
};

const lerErro = async (res: Response, padrao: string) => {
  try {
    const dados = await res.json();
    return dados.error || padrao;
  } catch {
    return padrao;
  }
};

const TokensIntegracao = () => {
  const [tokens, setTokens] = useState<TokenIntegracao[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [criarAberto, setCriarAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [validade, setValidade] = useState("90");
  const [escopo, setEscopo] = useState<Escopo>(ESCOPO_INICIAL);
  const [criando, setCriando] = useState(false);
  // Texto puro do token recém-criado. Só existe aqui, até o modal fechar.
  const [tokenGerado, setTokenGerado] = useState<string | null>(null);

  const [tokenEmAcao, setTokenEmAcao] = useState<{ token: TokenIntegracao; acao: "revogar" | "excluir" } | null>(null);
  const [executando, setExecutando] = useState(false);

  const carregar = async () => {
    try {
      const res = await fetch("/api/configuracoes/tokens-integracao", { credentials: "include" });
      if (!res.ok) throw new Error(await lerErro(res, "Erro ao carregar tokens."));
      setTokens(await res.json());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar tokens.");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregar(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const abrirCriacao = () => {
    setNome("");
    setValidade("90");
    setEscopo(ESCOPO_INICIAL);
    setTokenGerado(null);
    setCriarAberto(true);
  };

  const fecharCriacao = (aberto: boolean) => {
    if (aberto) return;
    setCriarAberto(false);
    setTokenGerado(null);
  };

  const semAcesso = Object.values(escopo).every((nivel) => nivel === "nenhum");

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error("Dê um nome ao token.");
      return;
    }
    setCriando(true);
    try {
      const res = await fetch("/api/configuracoes/tokens-integracao", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          escopo,
          validadeDias: validade ? Number(validade) : null,
        }),
      });
      if (!res.ok) throw new Error(await lerErro(res, "Erro ao gerar token."));
      const dados = (await res.json()) as { token: string; dados: TokenIntegracao };
      setTokenGerado(dados.token);
      setTokens((atuais) => [dados.dados, ...atuais]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao gerar token.");
    } finally {
      setCriando(false);
    }
  };

  const confirmarAcao = async () => {
    if (!tokenEmAcao) return;
    const { token, acao } = tokenEmAcao;
    setExecutando(true);
    try {
      const res = await fetch(
        acao === "revogar"
          ? `/api/configuracoes/tokens-integracao/${token.id}/revogar`
          : `/api/configuracoes/tokens-integracao/${token.id}`,
        { method: acao === "revogar" ? "PATCH" : "DELETE", credentials: "include" },
      );
      if (!res.ok) throw new Error(await lerErro(res, "Erro ao alterar o token."));
      toast.success(acao === "revogar" ? "Token revogado." : "Token excluído.");
      setTokenEmAcao(null);
      await carregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao alterar o token.");
    } finally {
      setExecutando(false);
    }
  };

  return (
    <section className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
      <div className="flex items-start justify-between gap-4 p-6">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-11 h-11 rounded-xl bg-muted flex items-center justify-center border border-border">
            <Key size={22} className="text-modamym-green" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Tokens de integração</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Acesso para sistemas externos, como a vitrine ou um assistente de IA.
            </p>
          </div>
        </div>
        <Button onClick={abrirCriacao} className="flex-shrink-0 gap-1.5">
          <Plus size={16} />
          Novo token
        </Button>
      </div>

      <div className="border-t border-border">
        {carregando ? (
          <p className="px-6 py-5 text-sm text-muted-foreground">Carregando...</p>
        ) : tokens.length === 0 ? (
          <p className="px-6 py-5 text-sm text-muted-foreground">Nenhum token gerado.</p>
        ) : (
          <ul className="divide-y divide-border">
            {tokens.map((token) => {
              const badge = BADGE_SITUACAO[token.situacao];
              return (
                <li key={token.id} className="px-6 py-4 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">{token.nome}</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.classe}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground font-mono">{token.prefixo}_…</p>
                    <p className="text-xs text-muted-foreground">{resumoEscopo(token.escopo)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Criado em {formatarData(token.criadoEm)}
                      {" · "}
                      {token.situacao === "revogado"
                        ? `revogado em ${formatarData(token.revogadoEm)}`
                        : token.expiraEm
                          ? `${token.situacao === "expirado" ? "expirou" : "expira"} em ${formatarData(token.expiraEm)}`
                          : "sem validade"}
                      {" · "}
                      {token.ultimoUsoEm ? `último uso em ${new Date(token.ultimoUsoEm).toLocaleString("pt-BR")}` : "nunca usado"}
                    </p>
                  </div>
                  {token.situacao === "ativo" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setTokenEmAcao({ token, acao: "revogar" })}
                      className="flex-shrink-0 gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Prohibit size={14} />
                      Revogar
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setTokenEmAcao({ token, acao: "excluir" })}
                      className="flex-shrink-0 gap-1.5 text-muted-foreground"
                    >
                      <Trash size={14} />
                      Excluir
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Dialog open={criarAberto} onOpenChange={fecharCriacao}>
        <DialogContent tamanho="medio" className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Key size={18} className="text-primary" />
              {tokenGerado ? "Token gerado" : "Novo token de integração"}
            </DialogTitle>
          </DialogHeader>

          {tokenGerado ? (
            <>
              <div className="px-6 py-5 space-y-4">
                <div className="flex items-start gap-2 rounded-xl px-4 py-3 bg-warning border border-warning-foreground/25 text-warning-foreground text-sm">
                  <Warning size={18} className="flex-shrink-0 mt-0.5" />
                  Copie agora: o token não será mostrado de novo.
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 min-w-0 break-all select-all rounded-md bg-background border border-border px-3 py-2 font-mono text-xs">
                    {tokenGerado}
                  </code>
                  <Button
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(tokenGerado);
                      toast.success("Token copiado.");
                    }}
                    className="flex-shrink-0 gap-1.5"
                  >
                    <Copy size={16} />
                    Copiar
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Envie no cabeçalho <code className="font-mono">Authorization: Bearer</code>.
                </p>
              </div>
              <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
                <Button onClick={() => fecharCriacao(false)}>Concluir</Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={criar}>
              <div className="px-6 py-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="nome-token" className={CLASSE_ROTULO}>
                      Nome <span className="text-destructive">*</span>
                    </Label>
                    <input
                      id="nome-token"
                      className={CLASSE_CAMPO}
                      placeholder="Ex: Vitrine da loja"
                      value={nome}
                      maxLength={100}
                      onChange={(e) => setNome(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="validade-token" className={CLASSE_ROTULO}>
                      Validade
                    </Label>
                    <select
                      id="validade-token"
                      className={CLASSE_CAMPO}
                      value={validade}
                      onChange={(e) => setValidade(e.target.value)}
                    >
                      {VALIDADES.map((v) => (
                        <option key={v.label} value={v.valor}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className={CLASSE_ROTULO}>Acesso</Label>
                  <div className="rounded-xl border border-border divide-y divide-border">
                    {DOMINIOS.map((dominio) => (
                      <div key={dominio.chave} className="flex items-center justify-between gap-4 px-4 py-2.5">
                        <span className="text-sm font-medium text-foreground">{dominio.label}</span>
                        <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-0.5">
                          {NIVEIS.map((nivel) => (
                            <button
                              key={nivel.chave}
                              type="button"
                              onClick={() => setEscopo((atual) => ({ ...atual, [dominio.chave]: nivel.chave }))}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                escopo[dominio.chave] === nivel.chave
                                  ? "bg-card text-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {nivel.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">Escrita inclui leitura.</p>
                </div>
              </div>

              <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
                <Button type="submit" disabled={criando || semAcesso || !nome.trim()} className="gap-1.5">
                  <ShieldCheck size={16} />
                  {criando ? "Gerando..." : "Gerar token"}
                </Button>
                <Button type="button" variant="outline" onClick={() => fecharCriacao(false)} disabled={criando}>
                  Cancelar
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!tokenEmAcao} onOpenChange={(aberto) => !aberto && setTokenEmAcao(null)}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              {tokenEmAcao?.acao === "revogar" ? (
                <Prohibit size={16} className="text-destructive" />
              ) : (
                <Trash size={16} className="text-destructive" />
              )}
              {tokenEmAcao?.acao === "revogar" ? "Revogar token" : "Excluir token"}
            </DialogTitle>
            <p className="text-sm text-muted-foreground truncate mt-1">{tokenEmAcao?.token.nome}</p>
          </DialogHeader>
          <div className="px-6 py-5 text-sm text-muted-foreground">
            {tokenEmAcao?.acao === "revogar"
              ? "O token para de funcionar na hora, e quem o usa perde o acesso."
              : "O token sai da lista. Esta ação não pode ser desfeita."}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button variant="destructive" onClick={confirmarAcao} disabled={executando}>
              {executando ? "Aguarde..." : tokenEmAcao?.acao === "revogar" ? "Revogar" : "Excluir"}
            </Button>
            <Button variant="outline" onClick={() => setTokenEmAcao(null)} disabled={executando}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default TokensIntegracao;

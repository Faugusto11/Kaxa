import { Redacted } from "@/Context/DemoModeContext";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CaretRight, Copy, DownloadSimple, Key, Plus, Prohibit, ShieldCheck, Trash, Warning } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CLASSE_CAMPO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import { baixarExtensaoClaude } from "@/lib/extensaoClaude";

// Tokens de integração externa (#46): o sistema concedendo acesso a algo de fora (vitrine, cliente
// de IA via MCP). É o sentido oposto do card do Mercado Livre, por isso fica numa seção à parte.

// Áreas agrupadas como no painel de apps do Mercado Livre: o grupo define tudo de uma vez e abre
// para ajustar item a item. As chaves espelham DOMINIOS_INTEGRACAO do backend; os grupos são só da
// tela. Só leitura: nota/etiqueta só se baixam, e financeiro/compras são registro do admin.
type Dominio =
  | "produtos"
  | "estoque"
  | "custos"
  | "categorias"
  | "familias"
  | "anuncios"
  | "promocoes"
  | "tabelas_medidas"
  | "vendas"
  | "documentos_venda"
  | "financeiro"
  | "compras";

type Item = { chave: Dominio; label: string; descricao: string; somenteLeitura: boolean };
type Grupo = { chave: string; label: string; itens: Item[] };

const GRUPOS: Grupo[] = [
  {
    chave: "catalogo",
    label: "Catálogo",
    itens: [
      { chave: "produtos", label: "Produtos", descricao: "Nome, SKU, descrição e fotos", somenteLeitura: false },
      { chave: "estoque", label: "Estoque", descricao: "Quantidade disponível", somenteLeitura: false },
      { chave: "custos", label: "Custos", descricao: "Custo de compra dos produtos", somenteLeitura: false },
      { chave: "categorias", label: "Categorias", descricao: "Categorias e atributos", somenteLeitura: false },
      { chave: "familias", label: "Famílias", descricao: "Variações agrupadas", somenteLeitura: false },
    ],
  },
  {
    chave: "anuncios",
    label: "Anúncios",
    itens: [
      { chave: "anuncios", label: "Anúncios", descricao: "Dados, preço e status no Mercado Livre", somenteLeitura: false },
      { chave: "promocoes", label: "Campanhas", descricao: "Descontos e promoções", somenteLeitura: false },
      { chave: "tabelas_medidas", label: "Tabelas de medidas", descricao: "Guias de tamanho", somenteLeitura: false },
    ],
  },
  {
    chave: "vendas",
    label: "Vendas",
    itens: [
      { chave: "vendas", label: "Vendas", descricao: "Pedidos do Mercado Livre e vendas manuais", somenteLeitura: false },
      { chave: "documentos_venda", label: "Nota fiscal e etiqueta", descricao: "Download dos documentos", somenteLeitura: true },
    ],
  },
  {
    chave: "financeiro",
    label: "Financeiro",
    itens: [
      { chave: "financeiro", label: "Faturamento e lucro", descricao: "Resumo e lucro (precisa de Custos)", somenteLeitura: true },
      { chave: "compras", label: "Compras", descricao: "Entradas de estoque por nota", somenteLeitura: true },
    ],
  },
];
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
  { chave: "nenhum", label: "Sem acesso" },
  { chave: "leitura", label: "Leitura" },
  { chave: "escrita", label: "Leitura e escrita" },
];

const VALIDADES = [
  { valor: "30", label: "30 dias" },
  { valor: "90", label: "90 dias" },
  { valor: "365", label: "1 ano" },
];

const ITENS = GRUPOS.flatMap((g) => g.itens);

const ESCOPO_INICIAL = Object.fromEntries(ITENS.map((d) => [d.chave, "nenhum"])) as Escopo;

const BADGE_SITUACAO = {
  ativo: { classe: "bg-primary-soft text-primary-soft-foreground", label: "Ativo" },
  expirado: { classe: "bg-warning text-warning-foreground", label: "Expirado" },
  revogado: { classe: "bg-muted text-muted-foreground", label: "Revogado" },
};

const formatarData = (data: string | null) => (data ? new Date(data).toLocaleDateString("pt-BR") : null);

const LABEL_NIVEL: Record<Nivel, string> = { nenhum: "sem acesso", leitura: "leitura", escrita: "leitura e escrita" };

const nivelPermitido = (item: Item, nivel: Nivel): Nivel => (item.somenteLeitura && nivel === "escrita" ? "leitura" : nivel);

// Nível que, aplicado ao grupo inteiro (respeitando os itens só de leitura), dá o estado atual.
// null = itens com níveis diferentes.
const nivelDoGrupo = (grupo: Grupo, escopo: Escopo): Nivel | null =>
  NIVEIS.find((nivel) => grupo.itens.every((item) => escopo[item.chave] === nivelPermitido(item, nivel.chave)))
    ?.chave ?? null;

// Grupo uniforme vira uma linha só ("Catálogo: leitura"); grupo misto lista os itens com acesso.
const resumoEscopo = (escopo: Escopo) => {
  const partes = GRUPOS.flatMap((grupo) => {
    const nivel = nivelDoGrupo(grupo, escopo);
    if (nivel === "nenhum") return [];
    if (nivel) return [`${grupo.label}: ${LABEL_NIVEL[nivel]}`];
    const itens = grupo.itens
      .filter((item) => escopo[item.chave] !== "nenhum")
      .map((item) => `${item.label} (${LABEL_NIVEL[escopo[item.chave]]})`);
    return [`${grupo.label}: ${itens.join(", ")}`];
  });
  return partes.length > 0 ? partes.join(" · ") : "Sem acesso";
};

const SeletorNivel = ({
  valor,
  onChange,
  somenteLeitura = false,
}: {
  valor: Nivel | null;
  onChange: (nivel: Nivel) => void;
  somenteLeitura?: boolean;
}) => (
  <SeletorSegmentado
    tamanho="pequeno"
    valor={valor}
    onChange={onChange}
    opcoes={NIVEIS.filter((nivel) => !somenteLeitura || nivel.chave !== "escrita").map((nivel) => ({
      valor: nivel.chave,
      rotulo: nivel.label,
    }))}
  />
);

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
  const [gruposAbertos, setGruposAbertos] = useState<string[]>([]);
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
    setGruposAbertos([]);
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
          validadeDias: Number(validade),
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
            <Key size={22} className="text-kaxa-green" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Tokens de integração</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Chaves de acesso à API para outros sistemas.
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
          <Button onClick={abrirCriacao} className="gap-1.5">
            <Plus size={16} />
            Novo token
          </Button>
          <Button
            variant="outline"
            className="gap-1.5"
            title="Extensão do Claude Desktop"
            onClick={() => baixarExtensaoClaude().catch(() => toast.error("Não foi possível baixar a extensão."))}
          >
            <DownloadSimple size={16} />
            Baixar extensão
          </Button>
        </div>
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
                    <p className="text-xs text-muted-foreground font-mono"><Redacted>{token.prefixo}_…</Redacted></p>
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
                    <Redacted>{tokenGerado}</Redacted>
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
                      placeholder="Ex: Assistente de IA"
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
                  <div className="rounded-xl border border-border divide-y divide-border overflow-hidden">
                    {GRUPOS.map((grupo) => {
                      const nivel = nivelDoGrupo(grupo, escopo);
                      const aberto = gruposAbertos.includes(grupo.chave);
                      const somenteLeitura = grupo.itens.every((item) => item.somenteLeitura);
                      return (
                        <div key={grupo.chave}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 px-4 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                setGruposAbertos((atual) =>
                                  atual.includes(grupo.chave) ? atual.filter((g) => g !== grupo.chave) : [...atual, grupo.chave],
                                )
                              }
                              aria-expanded={aberto}
                              className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                            >
                              <CaretRight
                                size={14}
                                weight="bold"
                                className={`text-muted-foreground shrink-0 transition-transform ${aberto ? "rotate-90" : ""}`}
                              />
                              <span className="text-sm font-semibold text-foreground">{grupo.label}</span>
                              {nivel === null && <span className="text-xs text-muted-foreground">Personalizado</span>}
                            </button>
                            <SeletorNivel
                              somenteLeitura={somenteLeitura}
                              valor={nivel}
                              onChange={(novo) =>
                                setEscopo((atual) => ({
                                  ...atual,
                                  ...Object.fromEntries(grupo.itens.map((item) => [item.chave, nivelPermitido(item, novo)])),
                                }))
                              }
                            />
                          </div>
                          {aberto && (
                            <div className="bg-muted/40 border-t border-border divide-y divide-border">
                              {grupo.itens.map((item) => (
                                <div
                                  key={item.chave}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 pl-10 pr-4 py-2.5"
                                >
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-foreground">{item.label}</p>
                                    <p className="text-xs text-muted-foreground">{item.descricao}</p>
                                  </div>
                                  <SeletorNivel
                                    somenteLeitura={item.somenteLeitura}
                                    valor={escopo[item.chave]}
                                    onChange={(novo) => setEscopo((atual) => ({ ...atual, [item.chave]: novo }))}
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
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

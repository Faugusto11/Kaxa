import { Redacted, useDemoMode } from "@/Context/DemoModeContext";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowSquareOut, Calculator, FileText, MapPin, Package, PencilSimple, Prohibit, Storefront, Tag, Trash, User, Warning } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ModalVendaManual from "@/components/Finances/ModalVendaManual";
import { useProductContext } from "@/Context/ProductContext";
import type { DocumentosVendaModel, StatusVenda, VendaDetalheModel } from "@/model/vendaModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const STATUS_LABEL: Record<StatusVenda, string> = { pago: "Pago", cancelado: "Cancelado" };
const STATUS_CLASS: Record<StatusVenda, string> = {
  pago: "bg-primary-soft text-primary-soft-foreground",
  cancelado: "bg-destructive/15 text-destructive",
};

const formatarPreco = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarData = (valor: string) =>
  new Date(valor).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

export default function SaleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // A nota e a etiqueta trazem nome, documento e endereço do comprador.
  const { demoMode } = useDemoMode();
  const [venda, setVenda] = useState<VendaDetalheModel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const { buscaTodosProdutos } = useProductContext();

  // Nota fiscal e etiqueta (#45): consultadas no ML à parte, para a página não esperar por elas. O
  // resultado guarda o id da venda a que pertence — ao trocar de venda, o da anterior é ignorado.
  const [consultaDocumentos, setConsultaDocumentos] = useState<
    { idVenda: number; dados?: DocumentosVendaModel; erro?: string } | null
  >(null);

  useEffect(() => {
    if (!venda || venda.origem_venda !== "mercado_livre") return;
    const idVenda = venda.id_venda;
    let cancelado = false;
    fetch(`/api/vendas/${idVenda}/documentos`, { credentials: "include" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Não foi possível consultar os documentos no Mercado Livre.");
        if (!cancelado) setConsultaDocumentos({ idVenda, dados: data });
      })
      .catch((err) => {
        if (!cancelado) {
          setConsultaDocumentos({ idVenda, erro: err instanceof Error ? err.message : "Não foi possível consultar os documentos." });
        }
      });
    return () => {
      cancelado = true;
    };
  }, [venda?.id_venda, venda?.origem_venda]); // eslint-disable-line react-hooks/exhaustive-deps

  // Emissão pelo Faturador: o ML emite depois de responder, então a tela passa a "pedida" e a nota
  // aparece quando a página for reaberta.
  const [confirmandoNota, setConfirmandoNota] = useState(false);
  const [emitindoNota, setEmitindoNota] = useState(false);
  const [notaPedida, setNotaPedida] = useState<number | null>(null);

  async function emitirNota() {
    if (!venda) return;
    setEmitindoNota(true);
    try {
      const res = await fetch(`/api/vendas/${venda.id_venda}/nota-fiscal`, { method: "POST", credentials: "include" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível pedir a emissão da nota.");
      }
      setNotaPedida(venda.id_venda);
      toast.success("Emissão pedida ao Mercado Livre.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível pedir a emissão da nota.");
    } finally {
      setEmitindoNota(false);
      setConfirmandoNota(false);
    }
  }

  // Ações só da venda manual (#50); a do ML é só leitura.
  const [editando, setEditando] = useState(false);
  const [confirmacao, setConfirmacao] = useState<"cancelar" | "excluir" | null>(null);
  const [executando, setExecutando] = useState(false);

  async function executarConfirmacao() {
    if (!venda || !confirmacao) return;
    setExecutando(true);
    try {
      const res = await fetch(
        confirmacao === "cancelar" ? `/api/vendas/${venda.id_venda}/cancelar` : `/api/vendas/${venda.id_venda}`,
        { method: confirmacao === "cancelar" ? "PATCH" : "DELETE", credentials: "include" },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível concluir a ação.");
      }
      buscaTodosProdutos();
      if (confirmacao === "excluir") {
        toast.success("Venda excluída e estoque devolvido.");
        navigate("/financeiro?aba=vendas", { replace: true });
        return;
      }
      setVenda(await res.json());
      toast.success("Venda cancelada e estoque devolvido.");
      setConfirmacao(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível concluir a ação.");
    } finally {
      setExecutando(false);
    }
  }

  async function carregar() {
    try {
      setCarregando(true);
      const res = await fetch(`/api/vendas/${id}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Venda não encontrada.");
        navigate("/financeiro?aba=vendas", { replace: true });
        return;
      }
      setVenda(data as VendaDetalheModel);
    } catch {
      toast.error("Erro ao carregar venda.");
      navigate("/financeiro?aba=vendas", { replace: true });
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (carregando) {
    return (
      <div className={CLASSE_PAGINA}>
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          Carregando venda...
        </div>
      </div>
    );
  }

  if (!venda) return null;

  const valorTotal = venda.itens.reduce((s, i) => s + i.valor_venda_item * i.quantidade_venda_item, 0);
  const totalUnidades = venda.itens.reduce((s, i) => s + i.quantidade_venda_item, 0);
  const nomeComprador = venda.nome_comprador_venda || venda.apelido_comprador_venda;
  const manual = venda.origem_venda === "manual";
  const consultaAtual = consultaDocumentos?.idVenda === venda.id_venda ? consultaDocumentos : null;
  const documentos = consultaAtual?.dados ?? null;
  const erroDocumentos = consultaAtual?.erro ?? null;

  return (
    <div className={CLASSE_PAGINA}>
      <header className="mb-6 md:mb-8 flex items-center gap-4">
        <BotaoVoltar rotaReserva="/financeiro?aba=vendas" />
        <div className="flex items-center gap-3">
          <div>
            <p className="text-lg font-semibold text-foreground">{manual ? "Venda" : "Pedido"} <Redacted>{venda.cod_venda}</Redacted></p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {formatarData(venda.data_venda)}
              {manual && ` · Venda manual${venda.canal_venda ? ` (${venda.canal_venda})` : ""}`}
            </p>
          </div>
          <Badge className={STATUS_CLASS[venda.status_venda]}>{STATUS_LABEL[venda.status_venda]}</Badge>
        </div>
        {manual && (
          <div className="ml-auto flex flex-wrap gap-2">
            {venda.status_venda === "pago" && (
              <>
                <Button variant="outline" onClick={() => setEditando(true)}>
                  <PencilSimple size={15} /> Editar
                </Button>
                <Button variant="outline" onClick={() => setConfirmacao("cancelar")}>
                  <Prohibit size={15} /> Cancelar venda
                </Button>
              </>
            )}
            <Button
              variant="outline"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => setConfirmacao("excluir")}
            >
              <Trash size={15} /> Excluir
            </Button>
          </div>
        )}
      </header>

      {editando && (
        <ModalVendaManual aberto onOpenChange={setEditando} venda={venda} onSalvo={setVenda} />
      )}

      <Dialog open={!!confirmacao} onOpenChange={(v) => { if (!v && !executando) setConfirmacao(null); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              {confirmacao === "cancelar" ? (
                <Prohibit size={16} className="text-destructive" />
              ) : (
                <Trash size={16} className="text-destructive" />
              )}
              {confirmacao === "cancelar" ? "Cancelar esta venda?" : "Excluir esta venda?"}
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 text-sm text-muted-foreground">
            {confirmacao === "cancelar"
              ? "A venda continua no histórico como cancelada, sai do faturamento e o estoque dos produtos é devolvido."
              : venda.status_venda === "pago"
                ? "A venda é apagada de vez e o estoque dos produtos é devolvido. Use para registros feitos por engano."
                : "A venda cancelada é apagada de vez do histórico."}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button
              variant={confirmacao === "excluir" ? "destructive" : "default"}
              disabled={executando}
              onClick={executarConfirmacao}
            >
              {executando ? "Aguarde..." : confirmacao === "cancelar" ? "Cancelar venda" : "Excluir venda"}
            </Button>
            <Button variant="outline" disabled={executando} onClick={() => setConfirmacao(null)}>
              Voltar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmandoNota} onOpenChange={(v) => { if (!v && !emitindoNota) setConfirmandoNota(false); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <FileText size={16} /> Emitir a nota fiscal?
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 text-sm text-muted-foreground">
            O Mercado Livre emite a nota deste pedido na SEFAZ.
          </div>
          <DialogFooter className="px-6 py-4 border-t border-border bg-muted flex justify-end gap-2">
            <Button disabled={emitindoNota} onClick={emitirNota}>
              {emitindoNota ? "Aguarde..." : "Emitir nota"}
            </Button>
            <Button variant="outline" disabled={emitindoNota} onClick={() => setConfirmandoNota(false)}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-card rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Valor total</p>
              <p className="text-2xl font-bold text-foreground">{formatarPreco(valorTotal)}</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Produtos diferentes</p>
              <p className="text-2xl font-bold text-foreground">{venda.itens.length}</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 col-span-2 sm:col-span-1">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Unidades</p>
              <p className="text-2xl font-bold text-foreground">{totalUnidades}</p>
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/40">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Package size={15} className="text-muted-foreground" />
                Itens vendidos
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider">Produto</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">Anúncio</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center hidden sm:table-cell">Qtd.</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right hidden sm:table-cell">Valor unit.</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {venda.itens.map((item) => (
                    <tr key={item.id_venda_item} className="hover:bg-muted/50 transition-colors align-top">
                      <td className="px-4 py-3">
                        {item.id_produto ? (
                          <Link
                            to={`/produtos/view/${item.id_produto}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline break-words"
                          >
                            {item.nome_produto ?? `Produto #${item.id_produto}`}
                          </Link>
                        ) : (
                          <p className="text-sm font-medium text-foreground break-words">{item.titulo_anuncio ?? "Item sem produto"}</p>
                        )}
                        {item.sku_produto && item.id_produto && (
                          <Link
                            to={`/produtos/view/${item.id_produto}`}
                            className="block text-[11px] text-muted-foreground font-mono mt-0.5 hover:text-primary hover:underline w-fit"
                          >
                            <Redacted>{item.sku_produto}</Redacted>
                          </Link>
                        )}
                        {!item.id_produto && (
                          <p className="text-[10px] text-muted-foreground mt-0.5">Sem vínculo com produto do sistema</p>
                        )}
                        {item.custo_venda_item === null && (
                          <p className="text-[11px] text-warning-foreground mt-0.5 flex items-center gap-1">
                            <Warning size={11} /> Sem custo cadastrado
                          </p>
                        )}
                        {/* Custo sem produto vinculado só pode ter vindo de uma regra aplicada no
                            Financeiro: a baixa automática só grava custo quando existe produto com
                            custo cadastrado. Marcar evita ler como medido o que foi arbitrado. */}
                        {item.custo_venda_item !== null && !item.id_produto && (
                          <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                            <Calculator size={11} /> Custo estimado por regra
                          </p>
                        )}
                        {item.id_anuncio !== null && (
                          <Link
                            to={`/anuncios/editar/${item.id_anuncio}`}
                            className="sm:hidden block text-[11px] text-muted-foreground font-mono mt-0.5 hover:text-primary hover:underline w-fit"
                          >
                            {item.codigo_anuncio_item}
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        {item.id_anuncio !== null ? (
                          <Link
                            to={`/anuncios/editar/${item.id_anuncio}`}
                            className="flex items-start gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline"
                          >
                            <span className="font-mono break-words">{item.codigo_anuncio_item}</span>
                            <ArrowSquareOut size={10} className="shrink-0 mt-0.5" />
                          </Link>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <span className="text-sm font-semibold text-foreground">{item.quantidade_venda_item}</span>
                      </td>
                      <td className="px-4 py-3 text-right hidden sm:table-cell">
                        <span className="text-sm text-foreground">{formatarPreco(item.valor_venda_item)}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-semibold text-foreground">
                          {formatarPreco(item.valor_venda_item * item.quantidade_venda_item)}
                        </span>
                        <span className="sm:hidden block text-[11px] text-muted-foreground whitespace-nowrap">
                          {item.quantidade_venda_item} × {formatarPreco(item.valor_venda_item)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/40">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <User size={15} className="text-muted-foreground" />
                Comprador
              </h2>
            </div>
            <div className="divide-y divide-border">
              <div className="px-4 py-3">
                <span className="text-sm text-muted-foreground block mb-1">Nome</span>
                <p className="text-sm font-medium text-foreground">
                  <Redacted>{nomeComprador ?? (manual ? "Não informado" : "Não informado pelo Mercado Livre")}</Redacted>
                </p>
                {venda.nome_comprador_venda && venda.apelido_comprador_venda && (
                  <p className="text-[11px] text-muted-foreground mt-0.5"><Redacted>@{venda.apelido_comprador_venda}</Redacted></p>
                )}
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/40">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <MapPin size={15} className="text-muted-foreground" />
                Entrega
              </h2>
            </div>
            <div className="px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                <Redacted>
                  {venda.cidade_venda && venda.estado_venda
                    ? `${venda.cidade_venda}/${venda.estado_venda}`
                    : venda.cidade_venda || venda.estado_venda || "Endereço não disponível"}
                </Redacted>
              </p>
            </div>
          </div>

          {!manual && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/40">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <FileText size={15} className="text-muted-foreground" />
                  Documentos
                </h2>
              </div>
              <div className="px-4 py-3 space-y-2">
                {erroDocumentos ? (
                  <p className="text-xs text-destructive">{erroDocumentos}</p>
                ) : !documentos ? (
                  <p className="text-xs text-muted-foreground">Consultando o Mercado Livre...</p>
                ) : (
                  [
                    { chave: "nota-fiscal", rotulo: "Baixar nota fiscal", icone: FileText, doc: documentos.nota_fiscal },
                    { chave: "etiqueta", rotulo: "Baixar etiqueta", icone: Tag, doc: documentos.etiqueta },
                  ].map(({ chave, rotulo, icone: Icone, doc }) =>
                    doc.disponivel && !demoMode ? (
                      <a
                        key={chave}
                        href={`/api/vendas/${venda.id_venda}/${chave}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
                      >
                        <Icone size={15} /> {rotulo}
                      </a>
                    ) : chave === "nota-fiscal" && notaPedida === venda.id_venda ? (
                      <p key={chave} className="text-xs text-muted-foreground">
                        Emissão pedida. Reabra a venda em alguns minutos.
                      </p>
                    ) : chave === "nota-fiscal" && documentos.nota_fiscal.pode_emitir ? (
                      <Button key={chave} variant="outline" className="w-full" onClick={() => setConfirmandoNota(true)}>
                        <FileText size={15} /> Emitir nota fiscal
                      </Button>
                    ) : (
                      <div key={chave}>
                        <button
                          type="button"
                          disabled
                          title={doc.disponivel ? "Oculto no modo apresentação." : (doc.motivo ?? undefined)}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium opacity-50 cursor-not-allowed"
                        >
                          <Icone size={15} /> {rotulo}
                        </button>
                        <p className="text-[11px] text-muted-foreground mt-1">{doc.disponivel ? "Oculto no modo apresentação." : doc.motivo}</p>
                      </div>
                    ),
                  )
                )}
              </div>
            </div>
          )}

          {manual && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/40">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Storefront size={15} className="text-muted-foreground" />
                  Origem
                </h2>
              </div>
              <div className="px-4 py-3">
                <p className="text-sm font-medium text-foreground">Registrada no sistema</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{venda.canal_venda ?? "Canal não informado"}</p>
              </div>
            </div>
          )}

          <div className="bg-card rounded-xl border border-border px-4 py-3">
            <p className="text-[11px] text-muted-foreground mb-1">ID interno</p>
            <p className="font-mono text-sm text-foreground">#{venda.id_venda}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

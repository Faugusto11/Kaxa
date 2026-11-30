import { Redacted } from "@/Context/DemoModeContext";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Check, Copy, Package, Truck } from "@phosphor-icons/react";
import type { CompraDetalheModel } from "@/model/financeiroModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const ORIGEM_LABEL: Record<"NFE" | "MANUAL", string> = { NFE: "NF-e", MANUAL: "Cadastro manual" };

const formatarPreco = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarData = (valor: string) =>
  new Date(valor).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

export default function PurchaseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [compra, setCompra] = useState<CompraDetalheModel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function carregar() {
    try {
      setCarregando(true);
      const res = await fetch(`/api/financeiro/compras/${id}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Compra não encontrada.");
        navigate("/financeiro?aba=compras", { replace: true });
        return;
      }
      setCompra(data as CompraDetalheModel);
    } catch {
      toast.error("Erro ao carregar compra.");
      navigate("/financeiro?aba=compras", { replace: true });
    } finally {
      setCarregando(false);
    }
  }

  function copiarChave(chave: string) {
    navigator.clipboard.writeText(chave);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  if (carregando) {
    return (
      <div className={CLASSE_PAGINA}>
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          Carregando compra...
        </div>
      </div>
    );
  }

  if (!compra) return null;

  const totalUnidades = compra.itens.reduce((s, i) => s + i.quantidade_entrada_estoque_item, 0);

  return (
    <div className={CLASSE_PAGINA}>
      <header className="mb-6 md:mb-8 flex items-center gap-4">
        <BotaoVoltar rotaReserva="/financeiro?aba=compras" />
        <div>
          <p className="text-lg font-semibold text-foreground"><Redacted>{compra.fornecedor_entrada_estoque}</Redacted></p>
          <p className="text-sm text-muted-foreground mt-0.5">Compra registrada em {formatarData(compra.data_entrada_estoque)}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-card rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Valor total</p>
              <p className="text-2xl font-bold text-foreground">{formatarPreco(compra.valor_total_entrada)}</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Produtos diferentes</p>
              <p className="text-2xl font-bold text-foreground">{compra.itens.length}</p>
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
                Itens da compra
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider">Produto</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">Dados fiscais</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center hidden sm:table-cell">Qtd.</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right hidden sm:table-cell">Custo unit.</th>
                    <th className="px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {compra.itens.map((item) => (
                    <tr key={item.id_entrada_estoque_item} className="hover:bg-muted/50 transition-colors align-top">
                      <td className="px-4 py-3">
                        <Link
                          to={`/produtos/view/${item.id_produto}`}
                          className="text-sm font-medium text-foreground hover:text-primary hover:underline break-words"
                        >
                          {item.nome_produto ?? `Produto #${item.id_produto}`}
                        </Link>
                        {item.sku_produto && (
                          <Link
                            to={`/produtos/view/${item.id_produto}`}
                            className="block text-[11px] text-muted-foreground font-mono mt-0.5 hover:text-primary hover:underline w-fit"
                          >
                            <Redacted>{item.sku_produto}</Redacted>
                          </Link>
                        )}
                        <p className="sm:hidden text-[11px] text-muted-foreground mt-0.5">NCM: {item.ncm_produto || "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-muted-foreground space-y-0.5 hidden sm:table-cell">
                        <p>GTIN: {item.gtin_produto || "—"}</p>
                        <p>NCM: {item.ncm_produto || "—"}</p>
                        <p>CEST: {item.cest_produto || "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <span className="text-sm font-semibold text-foreground">{item.quantidade_entrada_estoque_item}</span>
                      </td>
                      <td className="px-4 py-3 text-right hidden sm:table-cell">
                        <span className="text-sm text-foreground">{formatarPreco(item.custo_unitario_entrada_item)}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-semibold text-foreground">
                          {formatarPreco(item.quantidade_entrada_estoque_item * item.custo_unitario_entrada_item)}
                        </span>
                        <span className="sm:hidden block text-[11px] text-muted-foreground whitespace-nowrap">
                          {item.quantidade_entrada_estoque_item} × {formatarPreco(item.custo_unitario_entrada_item)}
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
                <Truck size={15} className="text-muted-foreground" />
                Origem
              </h2>
            </div>
            <div className="divide-y divide-border">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="text-sm text-muted-foreground">Tipo</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    compra.origem_entrada_estoque === "NFE" ? "bg-info text-info-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {ORIGEM_LABEL[compra.origem_entrada_estoque]}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="text-sm text-muted-foreground">Fornecedor</span>
                <span className="text-sm font-medium text-foreground text-right break-words">
                  <Redacted>{compra.fornecedor_entrada_estoque}</Redacted>
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="text-sm text-muted-foreground">Data</span>
                <span className="text-sm font-medium text-foreground">{formatarData(compra.data_entrada_estoque)}</span>
              </div>
              {compra.chave_nfe_entrada_estoque && (
                <div className="px-4 py-3">
                  <span className="text-sm text-muted-foreground block mb-1.5">Chave de acesso NF-e</span>
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] text-foreground font-mono break-all"><Redacted>{compra.chave_nfe_entrada_estoque}</Redacted></p>
                    <button
                      onClick={() => copiarChave(compra.chave_nfe_entrada_estoque!)}
                      className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                      title="Copiar chave NF-e"
                    >
                      {copiado ? <Check size={13} className="text-primary" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
              )}
              {compra.observacao_entrada_estoque && (
                <div className="px-4 py-3">
                  <span className="text-sm text-muted-foreground block mb-1">Observação</span>
                  <p className="text-sm text-foreground"><Redacted>{compra.observacao_entrada_estoque}</Redacted></p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-card rounded-xl border border-border px-4 py-3">
            <p className="text-[11px] text-muted-foreground mb-1">ID interno</p>
            <p className="font-mono text-sm text-foreground">#{compra.id_entrada_estoque}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

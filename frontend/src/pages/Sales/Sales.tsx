import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowClockwise, Receipt, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import type { StatusVenda, VendaDetalheModel } from "@/model/vendaModel";

const STATUS_LABEL: Record<StatusVenda, string> = {
  pago: "Pago",
  cancelado: "Cancelado",
};

const STATUS_CLASS: Record<StatusVenda, string> = {
  pago: "bg-primary/15 text-primary",
  cancelado: "bg-destructive/15 text-destructive",
};

const formatarPreco = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarData = (valor: string) =>
  new Date(valor).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

const valorVenda = (venda: VendaDetalheModel) =>
  venda.itens.reduce((soma, item) => soma + item.valor_venda_item * item.quantidade_venda_item, 0);

export default function Sales() {
  const [vendas, setVendas] = useState<VendaDetalheModel[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [filtroStatus, setFiltroStatus] = useState<StatusVenda | "">("");
  const [dataDe, setDataDe] = useState("");
  const [dataAte, setDataAte] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const params = new URLSearchParams();
      if (filtroStatus) params.set("status", filtroStatus);
      if (dataDe) params.set("data_de", dataDe);
      if (dataAte) params.set("data_ate", dataAte);

      const res = await fetch(`/api/vendas?${params.toString()}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar vendas.");
      setVendas(data.vendas ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar vendas.");
    } finally {
      setCarregando(false);
    }
  }, [filtroStatus, dataDe, dataAte]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const sincronizarML = async () => {
    setSincronizando(true);
    try {
      const res = await fetch("/api/vendas/sincronizar-ml", { method: "POST", credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao sincronizar vendas.");

      toast.success(
        `Sincronizado: ${data.vendas_inseridas} nova(s), ${data.vendas_atualizadas} atualizada(s), ${data.baixas_estoque_aplicadas} baixa(s) de estoque.`,
      );
      if (data.avisos?.length) {
        toast(`${data.avisos.length} item(ns) de pedido sem anúncio vinculado localmente.`, { icon: "⚠️" });
      }
      await carregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao sincronizar vendas.");
    } finally {
      setSincronizando(false);
    }
  };

  const totalPagas = vendas.filter((v) => v.status_venda === "pago").length;
  const totalCanceladas = vendas.filter((v) => v.status_venda === "cancelado").length;
  const faturamentoListado = vendas
    .filter((v) => v.status_venda === "pago")
    .reduce((soma, v) => soma + valorVenda(v), 0);

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      {!carregando && vendas.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Vendas listadas", valor: vendas.length, cor: "text-foreground" },
            { label: "Pagas", valor: totalPagas, cor: "text-primary" },
            { label: "Canceladas", valor: totalCanceladas, cor: "text-destructive" },
            { label: "Faturamento (pagas)", valor: formatarPreco(faturamentoListado), cor: "text-foreground" },
          ].map(({ label, valor, cor }) => (
            <div key={label} className="rounded-xl shadow-sm border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground font-medium">{label}</p>
              <p className={`text-xl md:text-2xl font-bold mt-2 ${cor}`}>{valor}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-card rounded-xl shadow-sm border border-border p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-y-4 gap-x-4 justify-between items-center">
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <input
              type="date"
              value={dataDe}
              onChange={(e) => setDataDe(e.target.value)}
              className="w-full sm:w-auto px-3 py-2.5 border border-border rounded-lg bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <input
              type="date"
              value={dataAte}
              onChange={(e) => setDataAte(e.target.value)}
              className="w-full sm:w-auto px-3 py-2.5 border border-border rounded-lg bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />

            <div className="relative">
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value as StatusVenda | "")}
                className="appearance-none w-full sm:w-40 pl-3 pr-8 py-2.5 border border-border rounded-lg bg-muted text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Todos os status</option>
                <option value="pago">Pagas</option>
                <option value="cancelado">Canceladas</option>
              </select>
              {filtroStatus && (
                <button
                  onClick={() => setFiltroStatus("")}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-muted-foreground hover:text-foreground"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <Button
            variant="outline"
            onClick={sincronizarML}
            disabled={sincronizando}
            title="Sincronizar vendas com o Mercado Livre"
            className="rounded-xl py-5 w-full md:w-auto"
          >
            <ArrowClockwise className={`h-4 w-4 flex-shrink-0 ${sincronizando ? "animate-spin" : ""}`} />
            {sincronizando ? "Sincronizando..." : "Sincronizar ML"}
          </Button>
        </div>
      </div>

      <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[820px] md:min-w-0">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Pedido</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Data</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Cidade/UF</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Itens</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Valor</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Estoque</th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {carregando ? (
                <TableLoadingRow colSpan={7} texto="Carregando vendas..." />
              ) : vendas.length === 0 ? (
                <TableEmptyRow
                  colSpan={7}
                  icone={Receipt}
                  titulo="Nenhuma venda encontrada"
                  dica='Clique em "Sincronizar ML" para buscar os pedidos confirmados no Mercado Livre.'
                />
              ) : (
                vendas.map((venda) => (
                  <tr key={venda.id_venda} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground">{venda.cod_venda}</td>
                    <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{formatarData(venda.data_venda)}</td>
                    <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">
                      {venda.cidade_venda && venda.estado_venda
                        ? `${venda.cidade_venda}/${venda.estado_venda}`
                        : "—"}
                    </td>
                    <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">
                      <div className="flex flex-col gap-0.5">
                        {venda.itens.map((item) => (
                          <Link
                            key={item.id_venda_item}
                            to={`/anuncios/editar/${item.id_anuncio}`}
                            className="hover:text-primary hover:underline truncate max-w-[220px]"
                            title={item.titulo_anuncio}
                          >
                            {item.quantidade_venda_item}x {item.nome_produto ?? item.codigo_anuncio_item}
                          </Link>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground">
                      {formatarPreco(valorVenda(venda))}
                    </td>
                    <td className="px-4 md:px-6 py-4">
                      {venda.status_venda === "pago" ? (
                        <Badge
                          className={venda.baixa_estoque_aplicada_venda ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}
                        >
                          {venda.baixa_estoque_aplicada_venda ? "Baixado" : "Pendente"}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 md:px-6 py-4">
                      <Badge className={STATUS_CLASS[venda.status_venda]}>{STATUS_LABEL[venda.status_venda]}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowClockwise, ChartLineUp, Package, Receipt, Warning, X } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import type { AgrupamentoLucroModel, CompraDetalheModel, LinhaRankingLucroModel, ResumoFinanceiroModel } from "@/model/financeiroModel";
import type { StatusVenda, VendaDetalheModel } from "@/model/vendaModel";

type Aba = "geral" | "compras" | "vendas";

const ABAS: { chave: Aba; label: string }[] = [
  { chave: "geral", label: "Visão geral" },
  { chave: "compras", label: "Compras" },
  { chave: "vendas", label: "Vendas" },
];

const AGRUPAMENTO_LABEL: Record<AgrupamentoLucroModel, string> = {
  produto: "Produto",
  familia: "Família",
  anuncio: "Anúncio",
  dia: "Dia",
  semana: "Semana",
  mes: "Mês",
};

const STATUS_VENDA_LABEL: Record<StatusVenda, string> = {
  pago: "Pago",
  cancelado: "Cancelado",
};

const STATUS_VENDA_CLASS: Record<StatusVenda, string> = {
  pago: "bg-primary/15 text-primary",
  cancelado: "bg-destructive/15 text-destructive",
};

const ORIGEM_COMPRA_LABEL: Record<"NFE" | "MANUAL", string> = {
  NFE: "NF-e",
  MANUAL: "Manual",
};

const formatarPreco = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarData = (valor: string) =>
  new Date(valor).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

const valorVenda = (venda: VendaDetalheModel) =>
  venda.itens.reduce((soma, item) => soma + item.valor_venda_item * item.quantidade_venda_item, 0);

// Quantidade total de peças vendidas nesse pedido — soma de todos os produtos, mesmo quando são
// diferentes entre si (pedido com mais de um item vendido no mesmo carrinho).
const quantidadeTotalVenda = (venda: VendaDetalheModel) =>
  venda.itens.reduce((soma, item) => soma + item.quantidade_venda_item, 0);

export default function FaturamentoLucro() {
  const [aba, setAba] = useState<Aba>("geral");

  const [resumo, setResumo] = useState<ResumoFinanceiroModel | null>(null);
  const [ranking, setRanking] = useState<LinhaRankingLucroModel[]>([]);
  const [vendas, setVendas] = useState<VendaDetalheModel[]>([]);
  const [compras, setCompras] = useState<CompraDetalheModel[]>([]);

  const [carregando, setCarregando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [agrupamento, setAgrupamento] = useState<AgrupamentoLucroModel>("produto");
  const [dataDe, setDataDe] = useState("");
  const [dataAte, setDataAte] = useState("");
  const [filtroStatusVenda, setFiltroStatusVenda] = useState<StatusVenda | "">("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const paramsBase = new URLSearchParams();
      if (dataDe) paramsBase.set("data_de", dataDe);
      if (dataAte) paramsBase.set("data_ate", dataAte);

      const paramsVendas = new URLSearchParams(paramsBase);
      if (filtroStatusVenda) paramsVendas.set("status", filtroStatusVenda);

      const [resResumo, resLucro, resVendas, resCompras] = await Promise.all([
        fetch(`/api/financeiro/resumo?${paramsBase.toString()}`, { credentials: "include" }),
        fetch(`/api/financeiro/lucro?${paramsBase.toString()}&agrupar_por=${agrupamento}`, { credentials: "include" }),
        fetch(`/api/vendas?${paramsVendas.toString()}`, { credentials: "include" }),
        fetch(`/api/financeiro/compras?${paramsBase.toString()}`, { credentials: "include" }),
      ]);
      const dadosResumo = await resResumo.json();
      const dadosLucro = await resLucro.json();
      const dadosVendas = await resVendas.json();
      const dadosCompras = await resCompras.json();
      if (!resResumo.ok) throw new Error(dadosResumo.error || "Erro ao carregar resumo financeiro.");
      if (!resLucro.ok) throw new Error(dadosLucro.error || "Erro ao carregar ranking de lucro.");
      if (!resVendas.ok) throw new Error(dadosVendas.error || "Erro ao carregar vendas.");
      if (!resCompras.ok) throw new Error(dadosCompras.error || "Erro ao carregar compras.");

      setResumo(dadosResumo as ResumoFinanceiroModel);
      setRanking((dadosLucro.linhas ?? []) as LinhaRankingLucroModel[]);
      setVendas((dadosVendas.vendas ?? []) as VendaDetalheModel[]);
      setCompras((dadosCompras.compras ?? []) as CompraDetalheModel[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar dados financeiros.");
    } finally {
      setCarregando(false);
    }
  }, [dataDe, dataAte, agrupamento, filtroStatusVenda]);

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

  const totalGastoCompras = compras.reduce((soma, c) => soma + c.valor_total_entrada, 0);

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <h1 className="text-lg font-bold text-foreground">Financeiro</h1>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="date"
            value={dataDe}
            onChange={(e) => setDataDe(e.target.value)}
            className="px-3 py-2.5 border border-border rounded-lg bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <input
            type="date"
            value={dataAte}
            onChange={(e) => setDataAte(e.target.value)}
            className="px-3 py-2.5 border border-border rounded-lg bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <Button
            variant="outline"
            onClick={sincronizarML}
            disabled={sincronizando}
            title="Sincronizar vendas com o Mercado Livre"
            className="rounded-xl py-5"
          >
            <ArrowClockwise className={`h-4 w-4 flex-shrink-0 ${sincronizando ? "animate-spin" : ""}`} />
            {sincronizando ? "Sincronizando..." : "Sincronizar ML"}
          </Button>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-xl bg-muted p-1 mb-6">
        {ABAS.map((tab) => (
          <button
            key={tab.chave}
            onClick={() => setAba(tab.chave)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              aba === tab.chave
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {aba === "geral" && (
        <>
          {!carregando && resumo?.total_vendas === 0 ? (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center gap-4">
              <div className="bg-muted text-muted-foreground p-5 rounded-full">
                <ChartLineUp size={32} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-foreground">Ainda não há vendas registradas</h2>
                <p className="text-sm text-muted-foreground max-w-md">
                  Clique em "Sincronizar ML" para buscar os pedidos confirmados no Mercado Livre. Os
                  indicadores de faturamento, custos e lucro aparecem aqui assim que houver vendas.
                </p>
              </div>
            </div>
          ) : (
            <>
              {resumo && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                  {[
                    { label: "Faturamento", valor: formatarPreco(resumo.faturamento), cor: "text-foreground" },
                    { label: "Custo (vendas)", valor: formatarPreco(resumo.custo), cor: "text-foreground" },
                    { label: "Lucro", valor: formatarPreco(resumo.lucro), cor: resumo.lucro >= 0 ? "text-primary" : "text-destructive" },
                    { label: "Vendas no período", valor: resumo.total_vendas, cor: "text-foreground" },
                  ].map(({ label, valor, cor }) => (
                    <div key={label} className="rounded-xl shadow-sm border border-border bg-card p-4">
                      <p className="text-xs text-muted-foreground font-medium">{label}</p>
                      <p className={`text-xl md:text-2xl font-bold mt-2 ${cor}`}>{valor}</p>
                    </div>
                  ))}
                </div>
              )}

              {resumo && resumo.itens_com_custo_ausente > 0 && (
                <div className="flex items-start gap-3 rounded-xl border border-warning bg-warning/10 p-4 mb-6">
                  <Warning className="h-5 w-5 text-warning-foreground shrink-0 mt-0.5" />
                  <p className="text-sm text-warning-foreground">
                    {resumo.itens_com_custo_ausente} item(ns) vendido(s) no período não tinham custo de produto
                    cadastrado — o lucro acima está subestimado para eles (tratados como custo zero). Cadastre o
                    custo do produto para corrigir o cálculo.
                  </p>
                </div>
              )}

              <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
                <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-border">
                  <h2 className="text-sm font-bold text-foreground">Ranking de lucro</h2>
                  <select
                    value={agrupamento}
                    onChange={(e) => setAgrupamento(e.target.value as AgrupamentoLucroModel)}
                    className="appearance-none pl-3 pr-8 py-2 border border-border rounded-lg bg-muted text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {Object.entries(AGRUPAMENTO_LABEL).map(([valor, label]) => (
                      <option key={valor} value={valor}>
                        Por {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left border-collapse min-w-[640px] md:min-w-0">
                    <thead className="bg-muted/50 border-b border-border">
                      <tr>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                          {AGRUPAMENTO_LABEL[agrupamento]}
                        </th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Faturamento</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Custo</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Lucro</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Dados</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {carregando ? (
                        <TableLoadingRow colSpan={5} texto="Carregando ranking..." />
                      ) : ranking.length === 0 ? (
                        <TableEmptyRow colSpan={5} icone={ChartLineUp} titulo="Nenhum dado no período selecionado" />
                      ) : (
                        ranking.map((linha) => (
                          <tr key={linha.chave} className="hover:bg-muted/30 transition-colors">
                            <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground">{linha.rotulo}</td>
                            <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{formatarPreco(linha.faturamento)}</td>
                            <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{formatarPreco(linha.custo)}</td>
                            <td className={`px-4 md:px-6 py-4 text-sm font-medium ${linha.lucro >= 0 ? "text-primary" : "text-destructive"}`}>
                              {formatarPreco(linha.lucro)}
                            </td>
                            <td className="px-4 md:px-6 py-4">
                              {linha.itens_com_custo_ausente > 0 ? (
                                <Badge className="bg-warning text-warning-foreground">
                                  {linha.itens_com_custo_ausente} sem custo
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">Completo</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {aba === "compras" && (
        <>
          {!carregando && compras.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="rounded-xl shadow-sm border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground font-medium">Total gasto no período</p>
                <p className="text-xl md:text-2xl font-bold mt-2 text-foreground">{formatarPreco(totalGastoCompras)}</p>
              </div>
              <div className="rounded-xl shadow-sm border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground font-medium">Entradas registradas</p>
                <p className="text-xl md:text-2xl font-bold mt-2 text-foreground">{compras.length}</p>
              </div>
            </div>
          )}

          <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Fornecedor</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Origem</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Data</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Itens</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Valor total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {carregando ? (
                    <TableLoadingRow colSpan={5} texto="Carregando compras..." />
                  ) : compras.length === 0 ? (
                    <TableEmptyRow
                      colSpan={5}
                      icone={Package}
                      titulo="Nenhuma compra encontrada"
                      dica="Entradas de estoque cadastradas em Produtos (manual ou por NF-e) aparecem aqui."
                    />
                  ) : (
                    compras.map((compra) => (
                      <tr key={compra.id_entrada_estoque} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground">
                          {compra.fornecedor_entrada_estoque}
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <Badge className="bg-muted text-muted-foreground">
                            {ORIGEM_COMPRA_LABEL[compra.origem_entrada_estoque]}
                          </Badge>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">
                          {formatarData(compra.data_entrada_estoque)}
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">
                          <div className="flex flex-col gap-0.5 max-h-24 overflow-y-auto">
                            {compra.itens.map((item) => (
                              <span key={item.id_entrada_estoque_item} className="truncate max-w-[220px]">
                                {item.quantidade_entrada_estoque_item}x {item.nome_produto ?? `Produto #${item.id_produto}`}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground">
                          {formatarPreco(compra.valor_total_entrada)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {aba === "vendas" && (
        <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
          <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-border">
            <h2 className="text-sm font-bold text-foreground">Vendas do Mercado Livre</h2>
            <div className="relative">
              <select
                value={filtroStatusVenda}
                onChange={(e) => setFiltroStatusVenda(e.target.value as StatusVenda | "")}
                className="appearance-none w-40 pl-3 pr-8 py-2 border border-border rounded-lg bg-muted text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Todos os status</option>
                <option value="pago">Pagas</option>
                <option value="cancelado">Canceladas</option>
              </select>
              {filtroStatusVenda && (
                <button
                  onClick={() => setFiltroStatusVenda("")}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-muted-foreground hover:text-foreground"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse min-w-[820px] md:min-w-0">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Pedido</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Data</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Cidade/UF</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Itens</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Valor</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Qtd. itens</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {carregando ? (
                  <TableLoadingRow colSpan={7} texto="Carregando vendas..." />
                ) : vendas.length === 0 ? (
                  <TableEmptyRow colSpan={7} icone={Receipt} titulo="Nenhuma venda encontrada" />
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
                        <div className="flex flex-col gap-0.5 max-h-24 overflow-y-auto">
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
                      <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">
                        {quantidadeTotalVenda(venda)} {quantidadeTotalVenda(venda) === 1 ? "item" : "itens"}
                      </td>
                      <td className="px-4 md:px-6 py-4">
                        <Badge className={STATUS_VENDA_CLASS[venda.status_venda]}>
                          {STATUS_VENDA_LABEL[venda.status_venda]}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

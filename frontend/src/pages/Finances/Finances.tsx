import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowCounterClockwise, ArrowRight, ArrowSquareOut, BellSlash, ChartLineUp, MagnifyingGlass, Package, Receipt, Warning, X } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import FiltroPeriodo from "@/components/Finances/FiltroPeriodo";
import { PERIODO_PADRAO, type PeriodoModel } from "@/model/periodoModel";
import type { AgrupamentoLucroModel, CompraDetalheModel, ItemCustoAusenteModel, LinhaRankingLucroModel, ResumoFinanceiroModel } from "@/model/financeiroModel";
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

// Só os três agrupamentos que descrevem "o que foi vendido". Dia/semana/mês continuam existindo na
// API (/financeiro/lucro?agrupar_por=), mas não cabem nesta tabela: colunas como preço por unidade
// e quantidade vendida respondem por anúncio ou produto, não por fatia de calendário.
const AGRUPAMENTOS_DA_TABELA: AgrupamentoLucroModel[] = ["anuncio", "produto", "familia"];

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

const quantidadeTotalCompra = (compra: CompraDetalheModel) =>
  compra.itens.reduce((soma, item) => soma + item.quantidade_entrada_estoque_item, 0);

// Resumo curto e de largura previsível para a coluna "Itens" — a lista completa (nomes de produto
// podem ser bem longos, e uma compra/venda pode ter vários produtos diferentes) fica só na página
// de detalhe. Colocar a lista inteira na célula da tabela é o que quebrava o layout antes.
const resumoItens = (totalProdutos: number, totalUnidades: number) =>
  `${totalProdutos} ${totalProdutos === 1 ? "produto" : "produtos"} · ${totalUnidades} un.`;

// Cartão de indicador do resumo. O `detalhe` carrega a explicação curta do número — sem ela,
// "Custo" e "Custo total" ficam indistinguíveis para quem abre a tela.
const CardMetrica = ({
  label,
  valor,
  detalhe,
  cor = "text-foreground",
}: {
  label: string;
  valor: string | number;
  detalhe?: string;
  cor?: string;
}) => (
  <div className="rounded-xl shadow-sm border border-border bg-card p-4">
    <p className="text-xs text-muted-foreground font-medium">{label}</p>
    <p className={`text-xl md:text-2xl font-bold mt-2 ${cor}`}>{valor}</p>
    {detalhe && <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">{detalhe}</p>}
  </div>
);

const CampoBusca = ({
  valor,
  onChange,
  placeholder,
}: {
  valor: string;
  onChange: (v: string) => void;
  placeholder: string;
}) => (
  <div className="relative w-full sm:max-w-xs">
    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
      <MagnifyingGlass className="h-4 w-4 text-muted-foreground" />
    </div>
    <input
      type="text"
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="block w-full pl-9 pr-8 py-2 border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
    />
    {valor && (
      <button
        onClick={() => onChange("")}
        className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-muted-foreground hover:text-foreground"
      >
        <X size={14} />
      </button>
    )}
  </div>
);

export default function FaturamentoLucro() {
  const [aba, setAba] = useState<Aba>("geral");

  const [resumo, setResumo] = useState<ResumoFinanceiroModel | null>(null);
  const [ranking, setRanking] = useState<LinhaRankingLucroModel[]>([]);
  const [vendas, setVendas] = useState<VendaDetalheModel[]>([]);
  const [compras, setCompras] = useState<CompraDetalheModel[]>([]);
  const [itensCustoAusente, setItensCustoAusente] = useState<ItemCustoAusenteModel[]>([]);

  const [carregando, setCarregando] = useState(true);
  const [agrupamento, setAgrupamento] = useState<AgrupamentoLucroModel>("anuncio");
  const [periodo, setPeriodo] = useState<PeriodoModel>(PERIODO_PADRAO);
  const [filtroStatusVenda, setFiltroStatusVenda] = useState<StatusVenda | "">("");
  const [buscaVendas, setBuscaVendas] = useState("");
  const [buscaCompras, setBuscaCompras] = useState("");

  const [vendaNoModal, setVendaNoModal] = useState<VendaDetalheModel | null>(null);
  const [compraNoModal, setCompraNoModal] = useState<CompraDetalheModel | null>(null);
  const [modalCustoAusenteAberto, setModalCustoAusenteAberto] = useState(false);
  const [mostrarIgnorados, setMostrarIgnorados] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const paramsBase = new URLSearchParams();
      if (periodo.de) paramsBase.set("data_de", periodo.de);
      if (periodo.ate) paramsBase.set("data_ate", periodo.ate);

      const paramsVendas = new URLSearchParams(paramsBase);
      if (filtroStatusVenda) paramsVendas.set("status", filtroStatusVenda);
      if (buscaVendas.trim()) paramsVendas.set("busca", buscaVendas.trim());

      const paramsCompras = new URLSearchParams(paramsBase);
      if (buscaCompras.trim()) paramsCompras.set("busca", buscaCompras.trim());

      const [resResumo, resLucro, resVendas, resCompras, resCustos] = await Promise.all([
        fetch(`/api/financeiro/resumo?${paramsBase.toString()}`, { credentials: "include" }),
        fetch(`/api/financeiro/lucro?${paramsBase.toString()}&agrupar_por=${agrupamento}`, { credentials: "include" }),
        fetch(`/api/vendas?${paramsVendas.toString()}`, { credentials: "include" }),
        fetch(`/api/financeiro/compras?${paramsCompras.toString()}`, { credentials: "include" }),
        fetch(`/api/financeiro/custos?${paramsBase.toString()}`, { credentials: "include" }),
      ]);
      const dadosResumo = await resResumo.json();
      const dadosLucro = await resLucro.json();
      const dadosVendas = await resVendas.json();
      const dadosCompras = await resCompras.json();
      const dadosCustos = await resCustos.json();
      if (!resResumo.ok) throw new Error(dadosResumo.error || "Erro ao carregar resumo financeiro.");
      if (!resLucro.ok) throw new Error(dadosLucro.error || "Erro ao carregar ranking de lucro.");
      if (!resVendas.ok) throw new Error(dadosVendas.error || "Erro ao carregar vendas.");
      if (!resCompras.ok) throw new Error(dadosCompras.error || "Erro ao carregar compras.");
      if (!resCustos.ok) throw new Error(dadosCustos.error || "Erro ao carregar itens sem custo.");

      setResumo(dadosResumo as ResumoFinanceiroModel);
      setRanking((dadosLucro.linhas ?? []) as LinhaRankingLucroModel[]);
      setVendas((dadosVendas.vendas ?? []) as VendaDetalheModel[]);
      setCompras((dadosCompras.compras ?? []) as CompraDetalheModel[]);
      setItensCustoAusente((dadosCustos.itens_com_custo_ausente ?? []) as ItemCustoAusenteModel[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar dados financeiros.");
    } finally {
      setCarregando(false);
    }
  }, [periodo.de, periodo.ate, agrupamento, filtroStatusVenda, buscaVendas, buscaCompras]);

  useEffect(() => {
    const timeout = setTimeout(carregar, 300);
    return () => clearTimeout(timeout);
  }, [carregar]);

  const totalGastoCompras = compras.reduce((soma, c) => soma + c.valor_total_entrada, 0);

  const itensCustoAusenteAtivos = itensCustoAusente.filter((item) => !item.ignorado);
  const itensCustoAusenteIgnorados = itensCustoAusente.filter((item) => item.ignorado);
  const itensNoModal = mostrarIgnorados ? itensCustoAusente : itensCustoAusenteAtivos;

  // Dispensa/reativa o aviso de um anúncio inteiro. Recarrega tudo em vez de mexer no estado local
  // porque o contador do alerta e a coluna "sem custo" do ranking vêm calculados do backend.
  const alternarIgnorarCusto = async (item: ItemCustoAusenteModel) => {
    try {
      const resposta = await fetch(`/api/financeiro/custos/anuncio-item/${item.id_anuncio_item}/ignorar`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ignorar: !item.ignorado }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.error || "Erro ao atualizar o aviso do anúncio.");

      toast.success(item.ignorado ? "Aviso reativado para este anúncio." : "Aviso dispensado para este anúncio.");
      await carregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar o aviso do anúncio.");
    }
  };

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex items-center gap-1 rounded-xl bg-muted p-1">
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
        <FiltroPeriodo periodo={periodo} onChange={setPeriodo} />
      </div>

      {aba === "geral" && (
        <>
          {!carregando && resumo?.total_vendas === 0 && resumo?.total_compras === 0 ? (
            <div className="min-h-[50vh] flex flex-col items-center justify-center text-center gap-4">
              <div className="bg-muted text-muted-foreground p-5 rounded-full">
                <ChartLineUp size={32} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-foreground">Ainda não há vendas registradas</h2>
                <p className="text-sm text-muted-foreground max-w-md">
                  As vendas confirmadas no Mercado Livre chegam automaticamente por notificação. Os
                  indicadores de faturamento, custos e lucro aparecem aqui assim que houver vendas.
                </p>
              </div>
            </div>
          ) : (
            <>
              {resumo && (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                    <CardMetrica
                      label="Faturamento"
                      valor={formatarPreco(resumo.faturamento)}
                      detalhe={`${resumo.total_vendas} ${resumo.total_vendas === 1 ? "venda paga" : "vendas pagas"} no período`}
                    />
                    <CardMetrica
                      label="Custo das vendas"
                      valor={formatarPreco(resumo.custo)}
                      detalhe="Custo só do que foi vendido"
                    />
                    <CardMetrica
                      label="Custo total (compras)"
                      valor={formatarPreco(resumo.custo_compras)}
                      detalhe={`Tudo que entrou em estoque · ${resumo.total_compras} ${resumo.total_compras === 1 ? "compra" : "compras"}`}
                    />
                    <CardMetrica
                      label="Lucro das vendas"
                      valor={formatarPreco(resumo.lucro)}
                      detalhe="Faturamento − custo das vendas"
                      cor={resumo.lucro >= 0 ? "text-primary" : "text-destructive"}
                    />
                  </div>

                  {/* O resultado de caixa fica separado dos indicadores de venda porque mede outra
                      coisa: um mês de reposição grande fecha negativo aqui mesmo com lucro positivo
                      em cada venda, e juntar os dois números na mesma fileira confundiria os dois. */}
                  <div className="rounded-xl shadow-sm border border-border bg-card p-4 mb-6">
                    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                      <div>
                        <p className="text-xs text-muted-foreground font-medium">Resultado de caixa</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Faturamento − custo total das compras do período
                        </p>
                      </div>
                      <div className="flex items-center gap-6 md:gap-8 flex-wrap">
                        <div>
                          <p className="text-[11px] text-muted-foreground">Entradas</p>
                          <p className="text-base font-semibold text-foreground">{formatarPreco(resumo.faturamento)}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">Saídas</p>
                          <p className="text-base font-semibold text-foreground">− {formatarPreco(resumo.custo_compras)}</p>
                        </div>
                        <div className="pl-6 md:pl-8 border-l border-border">
                          <p className="text-[11px] text-muted-foreground">Resultado</p>
                          <p
                            className={`text-xl font-bold ${
                              resumo.resultado_caixa >= 0 ? "text-primary" : "text-destructive"
                            }`}
                          >
                            {formatarPreco(resumo.resultado_caixa)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {resumo && resumo.itens_com_custo_ausente > 0 && (
                <button
                  type="button"
                  onClick={() => setModalCustoAusenteAberto(true)}
                  className="flex items-start gap-3 rounded-xl border border-warning bg-warning/10 p-4 mb-6 w-full text-left cursor-pointer hover:bg-warning/15 transition-colors"
                >
                  <Warning className="h-5 w-5 text-warning-foreground shrink-0 mt-0.5" />
                  <p className="text-sm text-warning-foreground">
                    {resumo.itens_com_custo_ausente} item(ns) vendido(s) no período não tinham custo de produto
                    cadastrado — o lucro acima está subestimado para eles (tratados como custo zero). Cadastre o
                    custo do produto para corrigir o cálculo.{" "}
                    <span className="underline whitespace-nowrap">Ver itens</span>
                  </p>
                </button>
              )}

              {/* Quando todos os avisos do período foram dispensados o alerta some — mas o caminho
                  de volta precisa continuar existindo, senão não há como reativar nenhum deles. */}
              {resumo && resumo.itens_com_custo_ausente === 0 && itensCustoAusenteIgnorados.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMostrarIgnorados(true);
                    setModalCustoAusenteAberto(true);
                  }}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-6 cursor-pointer transition-colors"
                >
                  <BellSlash size={13} className="shrink-0" />
                  {itensCustoAusenteIgnorados.length} item(ns) vendido(s) sem custo com o aviso dispensado
                  <span className="underline">ver</span>
                </button>
              )}

              <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
                <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-border">
                  <h2 className="text-sm font-bold text-foreground">
                    Desempenho por {AGRUPAMENTO_LABEL[agrupamento].toLowerCase()}
                  </h2>
                  <select
                    value={agrupamento}
                    onChange={(e) => setAgrupamento(e.target.value as AgrupamentoLucroModel)}
                    className="appearance-none pl-3 pr-8 py-2 border border-border rounded-lg bg-muted text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {AGRUPAMENTOS_DA_TABELA.map((valor) => (
                      <option key={valor} value={valor}>
                        Por {AGRUPAMENTO_LABEL[valor]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left border-collapse min-w-[840px] md:min-w-0">
                    <thead className="bg-muted/50 border-b border-border">
                      <tr>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                          {AGRUPAMENTO_LABEL[agrupamento]}
                        </th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Vendas</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Qtd.</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Preço/un.</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Faturamento</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Custo</th>
                        <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Lucro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {carregando ? (
                        <TableLoadingRow colSpan={7} texto="Carregando desempenho..." />
                      ) : ranking.length === 0 ? (
                        <TableEmptyRow colSpan={7} icone={ChartLineUp} titulo="Nenhum dado no período selecionado" />
                      ) : (
                        ranking.map((linha) => (
                          <tr key={linha.chave} className="hover:bg-muted/30 transition-colors">
                            <td className="px-4 md:px-6 py-4">
                              <p className="text-sm font-medium text-foreground">{linha.rotulo}</p>
                              {/* SKU discreto sob o nome: identifica o produto do sistema por trás do
                                  anúncio sem competir com o título. Vários SKUs acontecem quando o
                                  anúncio tem variações ligadas a produtos diferentes. */}
                              {linha.skus.length > 0 && (
                                <p className="text-[11px] text-muted-foreground font-mono mt-0.5 truncate">
                                  {linha.skus.length <= 2 ? linha.skus.join(" · ") : `${linha.skus.length} SKUs vinculados`}
                                </p>
                              )}
                              {/* Não ter família caracteriza um produto individual — dizer isso é
                                  mais útil do que deixar a linha parecer um cadastro pela metade. */}
                              {linha.individual && (
                                <p className="text-[11px] text-muted-foreground mt-0.5">Produto individual</p>
                              )}
                              {/* Sem SKU não há o que calcular de custo, e a saída é vincular. O
                                  atalho fica na própria linha para não obrigar a caçar o anúncio na
                                  outra tela. */}
                              {linha.skus.length === 0 && linha.id_anuncio !== null && (
                                <Link
                                  to={`/anuncios?vincular=${linha.id_anuncio}`}
                                  title="Vincular este anúncio a um produto do sistema"
                                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline mt-0.5"
                                >
                                  Vincular a um produto
                                  <ArrowSquareOut size={10} className="shrink-0" />
                                </Link>
                              )}
                              {linha.itens_com_custo_ausente > 0 && (
                                <Badge className="bg-warning text-warning-foreground mt-1">
                                  {linha.itens_com_custo_ausente} sem custo
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{linha.total_vendas}</td>
                            <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{linha.quantidade_vendida}</td>
                            <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{formatarPreco(linha.preco_medio_unitario)}</td>
                            <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground">
                              {formatarPreco(linha.faturamento)}
                            </td>
                            {/* Sem produto do sistema vinculado não existe custo cadastrado, e o
                                lucro seria só uma cópia do faturamento — mostrar "—" é mais honesto
                                do que exibir um número que não foi calculado. */}
                            {linha.skus.length === 0 ? (
                              <>
                                <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground" title="Anúncio sem produto do sistema vinculado">—</td>
                                <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground" title="Sem vínculo não há custo para calcular o lucro">—</td>
                              </>
                            ) : (
                              <>
                                <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground">{formatarPreco(linha.custo)}</td>
                                <td className={`px-4 md:px-6 py-4 text-sm font-medium ${linha.lucro >= 0 ? "text-primary" : "text-destructive"}`}>
                                  {formatarPreco(linha.lucro)}
                                </td>
                              </>
                            )}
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
            <div className="grid grid-cols-2 gap-4 mb-6 sm:max-w-lg">
              <CardMetrica label="Total gasto no período" valor={formatarPreco(totalGastoCompras)} />
              <CardMetrica label="Entradas registradas" valor={compras.length} />
            </div>
          )}

          <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
            <div className="px-4 md:px-6 py-4 border-b border-border">
              <CampoBusca
                valor={buscaCompras}
                onChange={setBuscaCompras}
                placeholder="Buscar por fornecedor, produto ou código do item..."
              />
            </div>
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Fornecedor</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Origem</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Data</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Itens</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Valor total</th>
                    <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {carregando ? (
                    <TableLoadingRow colSpan={6} texto="Carregando compras..." />
                  ) : compras.length === 0 ? (
                    <TableEmptyRow
                      colSpan={6}
                      icone={Package}
                      titulo="Nenhuma compra encontrada"
                      dica="Entradas de estoque cadastradas em Produtos (manual ou por NF-e) aparecem aqui."
                    />
                  ) : (
                    compras.map((compra) => (
                      <tr key={compra.id_entrada_estoque} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground max-w-[200px] truncate">
                          {compra.fornecedor_entrada_estoque}
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <Badge className="bg-muted text-muted-foreground">
                            {ORIGEM_COMPRA_LABEL[compra.origem_entrada_estoque]}
                          </Badge>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">
                          {formatarData(compra.data_entrada_estoque)}
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm whitespace-nowrap">
                          <button
                            onClick={() => setCompraNoModal(compra)}
                            className="text-muted-foreground hover:text-primary hover:underline cursor-pointer"
                            title="Ver itens desta compra"
                          >
                            {resumoItens(compra.itens.length, quantidadeTotalCompra(compra))}
                          </button>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground whitespace-nowrap">
                          {formatarPreco(compra.valor_total_entrada)}
                        </td>
                        <td className="px-4 md:px-6 py-4 text-right">
                          <Link
                            to={`/financeiro/compras/${compra.id_entrada_estoque}`}
                            title="Ver detalhes da compra"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            Ver <ArrowRight size={13} />
                          </Link>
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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 md:px-6 py-4 border-b border-border">
            <CampoBusca
              valor={buscaVendas}
              onChange={setBuscaVendas}
              placeholder="Buscar por pedido, produto ou código do item..."
            />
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
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="px-4 md:px-6 py-4 text-xs font-bold text-muted-foreground uppercase tracking-wider"></th>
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
                      <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground whitespace-nowrap">{venda.cod_venda}</td>
                      <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">{formatarData(venda.data_venda)}</td>
                      <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground whitespace-nowrap">
                        {venda.cidade_venda && venda.estado_venda
                          ? `${venda.cidade_venda}/${venda.estado_venda}`
                          : "—"}
                      </td>
                      <td className="px-4 md:px-6 py-4 text-sm whitespace-nowrap">
                        <button
                          onClick={() => setVendaNoModal(venda)}
                          className="text-muted-foreground hover:text-primary hover:underline cursor-pointer"
                          title="Ver itens desta venda"
                        >
                          {resumoItens(venda.itens.length, quantidadeTotalVenda(venda))}
                        </button>
                      </td>
                      <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground whitespace-nowrap">
                        {formatarPreco(valorVenda(venda))}
                      </td>
                      <td className="px-4 md:px-6 py-4">
                        <Badge className={STATUS_VENDA_CLASS[venda.status_venda]}>
                          {STATUS_VENDA_LABEL[venda.status_venda]}
                        </Badge>
                      </td>
                      <td className="px-4 md:px-6 py-4 text-right">
                        <Link
                          to={`/financeiro/vendas/${venda.id_venda}`}
                          title="Ver detalhes da venda"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Ver <ArrowRight size={13} />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={!!compraNoModal} onOpenChange={(v) => { if (!v) setCompraNoModal(null); }}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
          {compraNoModal && (
            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
                <DialogTitle className="text-base font-semibold text-foreground">
                  {compraNoModal.fornecedor_entrada_estoque}
                </DialogTitle>
                <p className="text-xs text-muted-foreground">{formatarData(compraNoModal.data_entrada_estoque)}</p>
              </DialogHeader>

              <div className="px-6 py-4 max-h-96 overflow-y-auto">
                <ul className="divide-y divide-border">
                  {compraNoModal.itens.map((item) => (
                    <li key={item.id_entrada_estoque_item} className="py-3">
                      <Link
                        to={`/produtos/view/${item.id_produto}`}
                        onClick={() => setCompraNoModal(null)}
                        className="text-sm font-medium text-foreground break-words hover:text-primary hover:underline"
                      >
                        {item.nome_produto ?? `Produto #${item.id_produto}`}
                      </Link>
                      <div className="flex items-center justify-between gap-4 mt-0.5">
                        <p className="text-xs text-muted-foreground">
                          {item.sku_produto ? (
                            <Link
                              to={`/produtos/view/${item.id_produto}`}
                              onClick={() => setCompraNoModal(null)}
                              className="font-mono hover:text-primary hover:underline"
                            >
                              {item.sku_produto}
                            </Link>
                          ) : null}
                          {item.sku_produto ? " · " : ""}
                          {item.quantidade_entrada_estoque_item} un.
                        </p>
                        <p className="text-xs font-medium text-foreground shrink-0">
                          {formatarPreco(item.custo_unitario_entrada_item)} / un.
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="px-6 py-3 border-t border-border bg-muted flex justify-end">
                <Link
                  to={`/financeiro/compras/${compraNoModal.id_entrada_estoque}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  onClick={() => setCompraNoModal(null)}
                >
                  Ver detalhes completos <ArrowRight size={13} />
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={modalCustoAusenteAberto} onOpenChange={setModalCustoAusenteAberto}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground">Itens sem custo cadastrado</DialogTitle>
            <p className="text-xs text-muted-foreground">
              O lucro do período está subestimado para estes itens — o custo foi tratado como zero.
              Dispensar o aviso não muda o cálculo: só para de cobrar um vínculo que não vai existir.
            </p>
          </DialogHeader>

          <div className="px-6 py-4 max-h-96 overflow-y-auto">
            {itensNoModal.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhum item para mostrar.</p>
            ) : (
              <ul className="divide-y divide-border">
                {itensNoModal.map((item, indice) => (
                  <li
                    key={`${item.id_venda}-${item.codigo_anuncio_item}-${indice}`}
                    className={`py-3 ${item.ignorado ? "opacity-60" : ""}`}
                  >
                    {/* Sem produto vinculado o nome do produto não existe, mas o título do anúncio
                        sim — é ele que identifica o que foi vendido. A pendência de vínculo desce
                        para o atalho abaixo, que leva direto ao modal de vincular na listagem. */}
                    <p className="text-sm font-medium text-foreground break-words">
                      {item.nome_produto ?? item.titulo_anuncio}
                    </p>
                    <div className="flex items-center justify-between gap-4 mt-0.5">
                      <p className="text-xs text-muted-foreground">
                        {formatarData(item.data_venda)} · {item.quantidade_venda_item} un.
                      </p>
                      <p className="text-xs font-medium text-foreground shrink-0">
                        {formatarPreco(item.valor_venda_item)} / un.
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 mt-1">
                      {item.nome_produto ? (
                        <Link
                          to={`/financeiro/vendas/${item.id_venda}`}
                          onClick={() => setModalCustoAusenteAberto(false)}
                          className="flex items-start gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline min-w-0"
                        >
                          <span className="truncate font-mono">{item.codigo_anuncio_item}</span>
                          <ArrowSquareOut size={10} className="shrink-0 mt-0.5" />
                        </Link>
                      ) : (
                        <Link
                          to={`/anuncios?vincular=${item.id_anuncio}`}
                          onClick={() => setModalCustoAusenteAberto(false)}
                          title="Vincular este anúncio a um produto do sistema"
                          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline min-w-0"
                        >
                          Sem vínculo com o sistema
                          <ArrowSquareOut size={10} className="shrink-0" />
                        </Link>
                      )}

                      {/* Dispensa o anúncio inteiro, não esta linha de venda: o mesmo MLB volta em
                          dezenas de pedidos e o aviso reapareceria na venda seguinte. */}
                      <button
                        type="button"
                        onClick={() => alternarIgnorarCusto(item)}
                        title={
                          item.ignorado
                            ? "Voltar a avisar sobre este anúncio"
                            : "Não avisar mais sobre este anúncio"
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground shrink-0 cursor-pointer transition-colors"
                      >
                        {item.ignorado ? <ArrowCounterClockwise size={11} /> : <BellSlash size={11} />}
                        {item.ignorado ? "Reativar aviso" : "Ignorar"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {itensCustoAusenteIgnorados.length > 0 && (
            <div className="px-6 py-3 border-t border-border">
              <button
                type="button"
                onClick={() => setMostrarIgnorados((valor) => !valor)}
                className="text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
              >
                {mostrarIgnorados
                  ? "Ocultar itens ignorados"
                  : `Mostrar ${itensCustoAusenteIgnorados.length} item(ns) ignorado(s)`}
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!vendaNoModal} onOpenChange={(v) => { if (!v) setVendaNoModal(null); }}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
          {vendaNoModal && (
            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
                <DialogTitle className="text-base font-semibold text-foreground">
                  Pedido {vendaNoModal.cod_venda}
                </DialogTitle>
                <p className="text-xs text-muted-foreground">{formatarData(vendaNoModal.data_venda)}</p>
              </DialogHeader>

              <div className="px-6 py-4 max-h-96 overflow-y-auto">
                <ul className="divide-y divide-border">
                  {vendaNoModal.itens.map((item) => (
                    <li key={item.id_venda_item} className="py-3">
                      {item.id_produto ? (
                        <Link
                          to={`/produtos/view/${item.id_produto}`}
                          onClick={() => setVendaNoModal(null)}
                          className="text-sm font-medium text-foreground hover:text-primary hover:underline break-words"
                        >
                          {item.nome_produto ?? `Produto #${item.id_produto}`}
                        </Link>
                      ) : (
                        <p className="text-sm font-medium text-foreground break-words">{item.titulo_anuncio}</p>
                      )}
                      <div className="flex items-center justify-between gap-4 mt-0.5">
                        <p className="text-xs text-muted-foreground">
                          {item.sku_produto ? `${item.sku_produto} · ` : ""}
                          {item.quantidade_venda_item} un.
                        </p>
                        <p className="text-xs font-medium text-foreground shrink-0">
                          {formatarPreco(item.valor_venda_item)} / un.
                        </p>
                      </div>
                      {!item.id_produto && (
                        <p className="text-[10px] text-muted-foreground/70 mt-0.5">Sem vínculo com produto do sistema</p>
                      )}
                      <Link
                        to={`/anuncios/editar/${item.id_anuncio}`}
                        onClick={() => setVendaNoModal(null)}
                        className="flex items-start gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline mt-1"
                      >
                        <span className="truncate font-mono">{item.codigo_anuncio_item}</span>
                        <ArrowSquareOut size={10} className="shrink-0 mt-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="px-6 py-3 border-t border-border bg-muted flex justify-end">
                <Link
                  to={`/financeiro/vendas/${vendaNoModal.id_venda}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  onClick={() => setVendaNoModal(null)}
                >
                  Ver detalhes completos <ArrowRight size={13} />
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

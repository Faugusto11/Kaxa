import { Redacted } from "@/Context/DemoModeContext";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CabecalhoOrdenavel } from "@/components/ui/cabecalho-ordenavel";
import { ordenarLista, type Ordenacao } from "@/lib/ordenacao";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowRight, ArrowSquareOut, BellSimple, CaretDown, MagnifyingGlass, Package, Plus, Receipt, X } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableEmptyRow, TableLoadingRow } from "@/components/ui/table-states";
import PaginacaoTabela from "@/components/ui/table-pagination";
import FiltroPeriodo from "@/components/Finances/FiltroPeriodo";
import type { RecorteAlertas } from "@/components/Finances/Alertas";
import VisaoGeral from "@/components/Finances/VisaoGeral";
import ModalVendaManual from "@/components/Finances/ModalVendaManual";
import { PERIODO_PADRAO, type PeriodoModel } from "@/model/periodoModel";
import { useMercadoLivre } from "@/Context/MercadoLivreContext";
import type { CompraDetalheModel } from "@/model/financeiroModel";
import type { EnviosModel, OrigemVenda, SituacaoEnvio, StatusVenda, VendaDetalheModel } from "@/model/vendaModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import { useParametroUrl, useParametroUrlNumero } from "@/lib/useParametroUrl";

type Aba = "geral" | "compras" | "vendas";

const ABAS: { chave: Aba; label: string }[] = [
  { chave: "geral", label: "Visão geral" },
  { chave: "compras", label: "Compras" },
  { chave: "vendas", label: "Vendas" },
];

const ENVIOS: { valor: SituacaoEnvio | "todas"; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "hoje", rotulo: "Envios de hoje" },
  { valor: "proximos", rotulo: "Próximos dias" },
  { valor: "transito", rotulo: "Em trânsito" },
  { valor: "finalizada", rotulo: "Finalizadas" },
];

const STATUS_VENDA_LABEL: Record<StatusVenda, string> = {
  pago: "Pago",
  cancelado: "Cancelado",
};

const STATUS_VENDA_CLASS: Record<StatusVenda, string> = {
  pago: "bg-primary-soft text-primary-soft-foreground",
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
  className,
}: {
  valor: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) => (
  <div className={cn("relative w-full sm:max-w-xs", className)}>
    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
      <MagnifyingGlass className="h-5 w-5 text-muted-foreground" />
    </div>
    <input
      type="text"
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="block w-full pl-10 pr-9 py-2.5 text-ellipsis border border-border rounded-lg bg-background text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
    />
    {valor && (
      <button
        onClick={() => onChange("")}
        className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground"
      >
        <X size={15} />
      </button>
    )}
  </div>
);

// Filtro de lista: ocupa a sobra da linha no celular e quebra para a de baixo quando não cabe.
const FiltroLista = ({
  valor,
  onChange,
  rotulo,
  className,
  children,
}: {
  valor: string;
  onChange: (v: string) => void;
  rotulo: string;
  className: string;
  children: ReactNode;
}) => (
  <div className={cn("relative flex-auto", className)}>
    <select
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      aria-label={rotulo}
      className="appearance-none w-full pl-2.5 pr-7 sm:pl-3 sm:pr-8 h-10.5 border border-border rounded-lg bg-background text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-ring"
    >
      {children}
    </select>
    {valor ? (
      <button
        onClick={() => onChange("")}
        aria-label="Limpar filtro"
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-muted-foreground hover:text-foreground"
      >
        <X size={15} />
      </button>
    ) : (
      <CaretDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
    )}
  </div>
);

export default function FaturamentoLucro() {
  // Esta tela só abre desconectada numa instalação que nunca integrou o ML (quem já integrou e
  // perdeu a conexão cai na tela de bloqueio). Aí o vazio não é "ainda não vendeu nada": é que não
  // existe conta de onde as vendas viriam, e é isso que a tela precisa dizer.
  const { conectado: mlConectado } = useMercadoLivre();

  // Aba, filtros, busca e página ficam na URL (#64): o voltar do detalhe de uma venda devolve a
  // aba Vendas como estava, em vez da Visão geral.
  const [abaUrl, setAbaUrl] = useParametroUrl("aba", "geral");
  const aba: Aba = ABAS.some((a) => a.chave === abaUrl) ? (abaUrl as Aba) : "geral";
  const setAba = setAbaUrl;

  const [vendas, setVendas] = useState<VendaDetalheModel[]>([]);
  const [compras, setCompras] = useState<CompraDetalheModel[]>([]);

  const [carregando, setCarregando] = useState(true);
  // Lista de alertas aberta: ?alertas=1 (todos, vindo do sino), ?alertas=disparados (faixa de atenção)
  // ou ?alerta=ID (um só, vindo da notificação dele).
  const [alertasUrl, setAlertasUrl] = useParametroUrl("alertas");
  const [alertaUrl, setAlertaUrl] = useParametroUrl("alerta");
  const [presetPeriodo, setPresetPeriodo] = useParametroUrl("periodo", PERIODO_PADRAO.preset);
  const [periodoDe, setPeriodoDe] = useParametroUrl("de", PERIODO_PADRAO.de);
  const [periodoAte, setPeriodoAte] = useParametroUrl("ate", PERIODO_PADRAO.ate);
  const periodo = useMemo<PeriodoModel>(
    () => ({ preset: presetPeriodo as PeriodoModel["preset"], de: periodoDe, ate: periodoAte }),
    [presetPeriodo, periodoDe, periodoAte],
  );
  const setPeriodo = (novo: PeriodoModel) => {
    setPresetPeriodo(novo.preset);
    setPeriodoDe(novo.de);
    setPeriodoAte(novo.ate);
  };
  const [filtroStatusVendaUrl, setFiltroStatusVenda] = useParametroUrl("status");
  const filtroStatusVenda = filtroStatusVendaUrl as StatusVenda | "";
  const [filtroOrigemVendaUrl, setFiltroOrigemVenda] = useParametroUrl("origem");
  const filtroOrigemVenda = filtroOrigemVendaUrl as OrigemVenda | "";
  const [envioUrl, setEnvioUrl] = useParametroUrl("envio", "todas");
  const filtroEnvio = ENVIOS.find((e) => e.valor === envioUrl)?.valor ?? "todas";
  const [envios, setEnvios] = useState<EnviosModel | null>(null);
  const [erroEnvios, setErroEnvios] = useState<string | null>(null);
  const [registrandoVenda, setRegistrandoVenda] = useState(false);
  const [buscaVendas, setBuscaVendas] = useParametroUrl("busca_vendas");
  const [buscaCompras, setBuscaCompras] = useParametroUrl("busca_compras");

  const [vendaNoModal, setVendaNoModal] = useState<VendaDetalheModel | null>(null);
  const [compraNoModal, setCompraNoModal] = useState<CompraDetalheModel | null>(null);
  const [paginaCompras, setPaginaCompras] = useParametroUrlNumero("pagina_compras");
  const [comprasPorPagina, setComprasPorPagina] = useState("20");
  const [paginaVendas, setPaginaVendas] = useParametroUrlNumero("pagina_vendas");
  const [vendasPorPagina, setVendasPorPagina] = useState("20");
  const [ordemCompras, setOrdemCompras] = useState<Ordenacao>(null);
  const [ordemVendas, setOrdemVendas] = useState<Ordenacao>(null);

  // Troca de filtro e o "aplicado" do modal de custos disparam cargas que podem terminar fora de
  // ordem; só a mais recente pode gravar na tela (#59).
  const ultimaCarga = useRef(0);

  const carregar = useCallback(async () => {
    const carga = ++ultimaCarga.current;
    setCarregando(true);
    try {
      const paramsBase = new URLSearchParams();
      if (periodo.de) paramsBase.set("data_de", periodo.de);
      if (periodo.ate) paramsBase.set("data_ate", periodo.ate);

      const paramsVendas = new URLSearchParams(paramsBase);
      if (filtroStatusVenda) paramsVendas.set("status", filtroStatusVenda);
      if (filtroOrigemVenda) paramsVendas.set("origem", filtroOrigemVenda);
      if (buscaVendas.trim()) paramsVendas.set("busca", buscaVendas.trim());

      const paramsCompras = new URLSearchParams(paramsBase);
      if (buscaCompras.trim()) paramsCompras.set("busca", buscaCompras.trim());

      // A Visão geral carrega os próprios dados (VisaoGeral.tsx); aqui ficam as abas Compras e Vendas.
      const [resVendas, resCompras] = await Promise.all([
        fetch(`/api/vendas?${paramsVendas.toString()}`, { credentials: "include" }),
        fetch(`/api/financeiro/compras?${paramsCompras.toString()}`, { credentials: "include" }),
      ]);
      const dadosVendas = await resVendas.json();
      const dadosCompras = await resCompras.json();
      if (carga !== ultimaCarga.current) return;
      if (!resVendas.ok) throw new Error(dadosVendas.error || "Erro ao carregar vendas.");
      if (!resCompras.ok) throw new Error(dadosCompras.error || "Erro ao carregar compras.");

      setVendas((dadosVendas.vendas ?? []) as VendaDetalheModel[]);
      setCompras((dadosCompras.compras ?? []) as CompraDetalheModel[]);
    } catch (err) {
      if (carga !== ultimaCarga.current) return;
      toast.error(err instanceof Error ? err.message : "Erro ao carregar dados financeiros.");
    } finally {
      if (carga === ultimaCarga.current) setCarregando(false);
    }
  }, [periodo.de, periodo.ate, filtroStatusVenda, filtroOrigemVenda, buscaVendas, buscaCompras]);

  useEffect(() => {
    const timeout = setTimeout(carregar, 300);
    return () => clearTimeout(timeout);
  }, [carregar]);

  // Situação dos envios, à parte da lista: vem do ML e não pode segurar a tabela.
  useEffect(() => {
    if (aba !== "vendas" || mlConectado !== true) return;
    let cancelado = false;
    fetch("/api/vendas/envios", { credentials: "include" })
      .then(async (res) => {
        const dados = await res.json();
        if (!res.ok) throw new Error(dados.error || "Não foi possível consultar os envios.");
        if (cancelado) return;
        setEnvios(dados as EnviosModel);
        setErroEnvios(null);
      })
      .catch((err) => {
        if (!cancelado) setErroEnvios(err instanceof Error ? err.message : "Não foi possível consultar os envios.");
      });
    return () => {
      cancelado = true;
    };
  }, [aba, mlConectado]);

  const envioPorVenda = useMemo(() => new Map(envios?.envios.map((e) => [e.id_venda, e])), [envios]);
  const situacaoDaVenda = (v: VendaDetalheModel): SituacaoEnvio | null => {
    if (!envios || v.origem_venda !== "mercado_livre") return null;
    if (v.status_venda === "cancelado") return "finalizada";
    return (
      envioPorVenda.get(v.id_venda)?.situacao ??
      (new Date(v.data_venda) < new Date(envios.desde) ? "finalizada" : null)
    );
  };
  const exibirEnvios = mlConectado === true;
  const vendasFiltradas =
    !exibirEnvios || filtroEnvio === "todas" ? vendas : vendas.filter((v) => situacaoDaVenda(v) === filtroEnvio);
  const prazoDaVenda = (v: VendaDetalheModel) => {
    const prazo = envioPorVenda.get(v.id_venda)?.despachar_ate;
    return prazo && v.status_venda === "pago" ? formatarData(prazo).slice(0, 5) : null;
  };

  const recorteAlertas: RecorteAlertas | null = alertaUrl
    ? Number(alertaUrl)
    : alertasUrl === "disparados"
      ? "disparados"
      : alertasUrl
        ? "todos"
        : null;
  const abrirAlertas = useCallback(
    (recorte: RecorteAlertas | null) => {
      setAlertaUrl(typeof recorte === "number" ? String(recorte) : "");
      setAlertasUrl(recorte === "todos" ? "1" : recorte === "disparados" ? "disparados" : "");
    },
    [setAlertaUrl, setAlertasUrl],
  );

  const totalGastoCompras = compras.reduce((soma, c) => soma + c.valor_total_entrada, 0);

  // A página é limitada no render, não corrigida por efeito: quando um filtro encolhe a lista, a
  // página guardada pode não existir mais, e mostrar vazio até um efeito rodar seria um piscar de
  // tela sem motivo. Voltar ao início quando o filtro muda é feito nos próprios controles.
  const fatiar = <T,>(itens: T[], pagina: number, porPagina: string) => {
    const tamanho = parseInt(porPagina);
    const inicio = Math.min(pagina, Math.max(0, Math.ceil(itens.length / tamanho) - 1)) * tamanho;
    return itens.slice(inicio, inicio + tamanho);
  };

  // Sem ordenação escolhida, vale a ordem da API (mais recentes primeiro).
  const comprasOrdenadas = ordenarLista(compras, ordemCompras, (c, coluna) => {
    if (coluna === "origem") return ORIGEM_COMPRA_LABEL[c.origem_entrada_estoque];
    if (coluna === "data") return c.data_entrada_estoque;
    if (coluna === "itens") return quantidadeTotalCompra(c);
    if (coluna === "valor") return c.valor_total_entrada;
    return c.fornecedor_entrada_estoque;
  });
  const vendasOrdenadas = ordenarLista(vendasFiltradas, ordemVendas, (v, coluna) => {
    if (coluna === "data") return v.data_venda;
    if (coluna === "local") return v.cidade_venda && v.estado_venda ? `${v.cidade_venda}/${v.estado_venda}` : null;
    if (coluna === "itens") return quantidadeTotalVenda(v);
    if (coluna === "valor") return valorVenda(v);
    if (coluna === "status") return STATUS_VENDA_LABEL[v.status_venda];
    return v.cod_venda;
  });
  const ordenarCompras = (nova: Ordenacao) => {
    setOrdemCompras(nova);
    setPaginaCompras(0);
  };
  const ordenarVendas = (nova: Ordenacao) => {
    setOrdemVendas(nova);
    setPaginaVendas(0);
  };

  const comprasDaPagina = fatiar(comprasOrdenadas, paginaCompras, comprasPorPagina);
  const vendasDaPagina = fatiar(vendasOrdenadas, paginaVendas, vendasPorPagina);

  // Trocar o período refaz as duas listas de uma vez, então as duas voltam ao começo.
  const alterarPeriodo = (novo: PeriodoModel) => {
    setPeriodo(novo);
    setPaginaCompras(0);
    setPaginaVendas(0);
  };

  return (
    <div className={CLASSE_PAGINA}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <SeletorSegmentado
          tamanho="grande"
          valor={aba}
          onChange={setAba}
          className="max-sm:w-full max-sm:[&>button]:flex-auto max-sm:[&>button]:justify-center max-sm:[&>button]:px-2"
          opcoes={ABAS.map((tab) => ({ valor: tab.chave, rotulo: tab.label }))}
        />
        <div className="flex w-full sm:w-auto min-w-0 items-center gap-2">
          {aba === "geral" && (
            <Button onClick={() => abrirAlertas("todos")} className="h-auto py-2.5">
              <BellSimple size={17} />
              Alertas
            </Button>
          )}
          <FiltroPeriodo periodo={periodo} onChange={alterarPeriodo} />
        </div>
      </div>

      {aba === "geral" && (
        <VisaoGeral
          periodo={periodo}
          mlConectado={mlConectado}
          recorteAlertas={recorteAlertas}
          onRecorteAlertas={abrirAlertas}
        />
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
                onChange={(v) => {
                  setBuscaCompras(v);
                  setPaginaCompras(0);
                }}
                placeholder="Buscar por fornecedor, produto ou código do item..."
              />
            </div>
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <CabecalhoOrdenavel rotulo="Fornecedor" coluna="fornecedor" ordem={ordemCompras} onOrdenar={ordenarCompras} />
                    <CabecalhoOrdenavel rotulo="Origem" coluna="origem" ordem={ordemCompras} onOrdenar={ordenarCompras} className="hidden lg:table-cell" />
                    <CabecalhoOrdenavel rotulo="Data" coluna="data" tipo="data" ordem={ordemCompras} onOrdenar={ordenarCompras} className="hidden lg:table-cell" />
                    <CabecalhoOrdenavel rotulo="Itens" coluna="itens" tipo="numero" ordem={ordemCompras} onOrdenar={ordenarCompras} className="hidden lg:table-cell" />
                    <CabecalhoOrdenavel rotulo="Valor total" coluna="valor" tipo="numero" ordem={ordemCompras} onOrdenar={ordenarCompras} />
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
                    comprasDaPagina.map((compra) => (
                      <tr key={compra.id_entrada_estoque} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 md:px-6 py-4 text-sm font-medium text-foreground lg:max-w-[200px] lg:truncate">
                          <Redacted>{compra.fornecedor_entrada_estoque}</Redacted>
                          <span className="lg:hidden block text-xs font-normal text-muted-foreground mt-0.5">
                            {formatarData(compra.data_entrada_estoque)} · {resumoItens(compra.itens.length, quantidadeTotalCompra(compra))}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4 hidden lg:table-cell">
                          <Badge className="bg-muted text-muted-foreground">
                            {ORIGEM_COMPRA_LABEL[compra.origem_entrada_estoque]}
                          </Badge>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground whitespace-nowrap hidden lg:table-cell">
                          {formatarData(compra.data_entrada_estoque)}
                        </td>
                        <td className="px-4 md:px-6 py-4 text-sm whitespace-nowrap hidden lg:table-cell">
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

            <PaginacaoTabela
              id="compras-por-pagina"
              rotulo="Compras por página"
              total={compras.length}
              pagina={paginaCompras}
              onPaginaChange={setPaginaCompras}
              porPagina={comprasPorPagina}
              onPorPaginaChange={setComprasPorPagina}
            />
          </div>
        </>
      )}

      {aba === "vendas" && (
        // Os pontos de quebra seguem o cartão (@container), não a janela: o menu lateral fixado tira ~180 px.
        <div className="@container bg-card rounded-xl shadow-sm border border-border overflow-hidden">
          {exibirEnvios && (
            <div className="overflow-x-auto px-4 @xl:px-6 pt-4">
              <SeletorSegmentado
                opcoes={ENVIOS.map(({ valor, rotulo }) => {
                  const contar = envios && (valor === "hoje" || valor === "proximos" || valor === "transito");
                  return {
                    valor,
                    rotulo: (
                      <span className="whitespace-nowrap">
                        {rotulo}
                        {contar ? ` (${vendas.filter((v) => situacaoDaVenda(v) === valor).length})` : ""}
                      </span>
                    ),
                  };
                })}
                valor={filtroEnvio}
                onChange={(v) => {
                  setEnvioUrl(v);
                  setPaginaVendas(0);
                }}
                className="@max-xl:grid @max-xl:grid-cols-2 @max-xl:[&>button]:justify-center @max-xl:[&>button]:px-1 @max-xl:[&>button]:py-2 @max-xl:[&>button:first-child]:col-span-2"
              />
            </div>
          )}
          <div className="flex flex-col @4xl:flex-row @4xl:items-center justify-between gap-3 px-4 @xl:px-6 py-4 border-b border-border">
            <CampoBusca
              valor={buscaVendas}
              onChange={(v) => {
                setBuscaVendas(v);
                setPaginaVendas(0);
              }}
              placeholder="Buscar por pedido, produto, comprador ou canal..."
              className="sm:max-w-none @4xl:max-w-xs"
            />
            <div className="flex flex-wrap items-center gap-2">
              <FiltroLista
                rotulo="Filtrar por origem"
                valor={filtroOrigemVenda}
                onChange={(v) => {
                  setFiltroOrigemVenda(v);
                  setPaginaVendas(0);
                }}
                className="@4xl:w-44"
              >
                <option value="">Todas as origens</option>
                <option value="mercado_livre">Mercado Livre</option>
                <option value="manual">Manuais</option>
              </FiltroLista>
              <FiltroLista
                rotulo="Filtrar por status"
                valor={filtroStatusVenda}
                onChange={(v) => {
                  setFiltroStatusVenda(v);
                  setPaginaVendas(0);
                }}
                className="@4xl:w-40"
              >
                <option value="">Todos os status</option>
                <option value="pago">Pagas</option>
                <option value="cancelado">Canceladas</option>
              </FiltroLista>
              <Button onClick={() => setRegistrandoVenda(true)} className="h-10.5 w-full @xl:w-auto">
                <Plus size={15} /> Registrar venda
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <CabecalhoOrdenavel rotulo="Pedido" coluna="pedido" ordem={ordemVendas} onOrdenar={ordenarVendas} className="pr-2 md:pl-4 @xl:px-6" />
                  <CabecalhoOrdenavel rotulo="Data" coluna="data" tipo="data" ordem={ordemVendas} onOrdenar={ordenarVendas} className="hidden @[850px]:table-cell" />
                  <CabecalhoOrdenavel rotulo="Cidade/UF" coluna="local" ordem={ordemVendas} onOrdenar={ordenarVendas} className="hidden @[1060px]:table-cell" />
                  <CabecalhoOrdenavel rotulo="Itens" coluna="itens" tipo="numero" ordem={ordemVendas} onOrdenar={ordenarVendas} className="hidden @[850px]:table-cell" />
                  <CabecalhoOrdenavel rotulo="Valor" coluna="valor" tipo="numero" ordem={ordemVendas} onOrdenar={ordenarVendas} className="px-2 md:px-2 @xl:px-6" />
                  <CabecalhoOrdenavel rotulo="Status" coluna="status" ordem={ordemVendas} onOrdenar={ordenarVendas} className="hidden @[850px]:table-cell" />
                  <th className="pl-0 pr-2 @xl:px-6 py-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {carregando ? (
                  <TableLoadingRow colSpan={7} texto="Carregando vendas..." />
                ) : exibirEnvios && filtroEnvio !== "todas" && erroEnvios && !envios ? (
                  <TableEmptyRow colSpan={7} icone={Receipt} titulo={erroEnvios} />
                ) : exibirEnvios && filtroEnvio !== "todas" && !envios ? (
                  <TableLoadingRow colSpan={7} texto="Consultando o Mercado Livre..." />
                ) : vendasFiltradas.length === 0 ? (
                  <TableEmptyRow colSpan={7} icone={Receipt} titulo="Nenhuma venda encontrada" />
                ) : (
                  vendasDaPagina.map((venda) => (
                    <tr key={venda.id_venda} className="hover:bg-muted/30 transition-colors">
                      <td className="pl-4 pr-2 @xl:px-6 py-4 text-xs @xs:text-[13px] @xl:text-sm font-medium text-foreground @xl:whitespace-nowrap">
                        <Redacted>{venda.cod_venda}</Redacted>
                        {venda.origem_venda === "manual" && (
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            Manual{venda.canal_venda ? ` · ${venda.canal_venda}` : ""}
                          </span>
                        )}
                        {prazoDaVenda(venda) && (
                          <span className="block text-[11px] font-semibold text-primary">Enviar até {prazoDaVenda(venda)}</span>
                        )}
                        <span className="@[850px]:hidden block text-[11px] font-normal text-muted-foreground">{formatarData(venda.data_venda)}</span>
                        {venda.cidade_venda && venda.estado_venda && (
                          <span className="@[1060px]:hidden block text-[11px] font-normal text-muted-foreground">
                            <Redacted>{`${venda.cidade_venda}/${venda.estado_venda}`}</Redacted>
                          </span>
                        )}
                        <button
                          onClick={() => setVendaNoModal(venda)}
                          className="@[850px]:hidden block py-0.5 text-left text-[11px] font-normal text-muted-foreground underline underline-offset-2 cursor-pointer"
                          title="Ver itens desta venda"
                        >
                          {resumoItens(venda.itens.length, quantidadeTotalVenda(venda))}
                        </button>
                      </td>
                      <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground whitespace-nowrap hidden @[850px]:table-cell">{formatarData(venda.data_venda)}</td>
                      <td className="px-4 md:px-6 py-4 text-sm text-muted-foreground whitespace-nowrap hidden @[1060px]:table-cell">
                        {venda.cidade_venda && venda.estado_venda
                          ? <Redacted>{`${venda.cidade_venda}/${venda.estado_venda}`}</Redacted>
                          : "—"}
                      </td>
                      <td className="px-4 md:px-6 py-4 text-sm whitespace-nowrap hidden @[850px]:table-cell">
                        <button
                          onClick={() => setVendaNoModal(venda)}
                          className="text-muted-foreground hover:text-primary hover:underline cursor-pointer"
                          title="Ver itens desta venda"
                        >
                          {resumoItens(venda.itens.length, quantidadeTotalVenda(venda))}
                        </button>
                      </td>
                      <td className="px-2 @xl:px-6 py-4 text-sm font-medium text-foreground whitespace-nowrap">
                        {formatarPreco(valorVenda(venda))}
                        <Badge className={`@[850px]:hidden flex mt-1 ${STATUS_VENDA_CLASS[venda.status_venda]}`}>
                          {STATUS_VENDA_LABEL[venda.status_venda]}
                        </Badge>
                      </td>
                      <td className="px-4 md:px-6 py-4 hidden @[850px]:table-cell">
                        <Badge className={STATUS_VENDA_CLASS[venda.status_venda]}>
                          {STATUS_VENDA_LABEL[venda.status_venda]}
                        </Badge>
                      </td>
                      <td className="pl-0 pr-2 @xl:px-6 py-4 text-right">
                        <Link
                          to={`/financeiro/vendas/${venda.id_venda}`}
                          title="Ver detalhes da venda"
                          aria-label="Ver detalhes da venda"
                          className="inline-flex items-center gap-1 @max-xl:p-2 text-xs font-medium text-primary hover:underline"
                        >
                          <span className="hidden @xl:inline">Ver</span> <ArrowRight className="size-4 @xl:size-[13px]" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginacaoTabela
            id="vendas-por-pagina"
            rotulo="Vendas por página"
            total={vendasFiltradas.length}
            pagina={paginaVendas}
            onPaginaChange={setPaginaVendas}
            porPagina={vendasPorPagina}
            onPorPaginaChange={setVendasPorPagina}
          />
        </div>
      )}

      <Dialog open={!!compraNoModal} onOpenChange={(v) => { if (!v) setCompraNoModal(null); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          {compraNoModal && (
            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
                <DialogTitle className="text-base font-semibold text-foreground">
                  <Redacted>{compraNoModal.fornecedor_entrada_estoque}</Redacted>
                </DialogTitle>
                <p className="text-xs text-muted-foreground">{formatarData(compraNoModal.data_entrada_estoque)}</p>
              </DialogHeader>

              <div className="px-6 py-4">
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
                              <Redacted>{item.sku_produto}</Redacted>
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

              <div className="shrink-0 px-6 py-3 border-t border-border bg-muted flex justify-end">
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

      {/* Montado só quando aberto: o formulário nasce limpo a cada registro. */}
      {registrandoVenda && (
        <ModalVendaManual aberto onOpenChange={setRegistrandoVenda} onSalvo={() => carregar()} />
      )}

      <Dialog open={!!vendaNoModal} onOpenChange={(v) => { if (!v) setVendaNoModal(null); }}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          {vendaNoModal && (
            <>
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
                <DialogTitle className="text-base font-semibold text-foreground">
                  Pedido <Redacted>{vendaNoModal.cod_venda}</Redacted>
                </DialogTitle>
                <p className="text-xs text-muted-foreground">{formatarData(vendaNoModal.data_venda)}</p>
              </DialogHeader>

              <div className="px-6 py-4">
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
                        <p className="text-sm font-medium text-foreground break-words">{item.titulo_anuncio ?? "Item sem produto"}</p>
                      )}
                      <div className="flex items-center justify-between gap-4 mt-0.5">
                        <p className="text-xs text-muted-foreground">
                          {item.sku_produto ? <><Redacted>{item.sku_produto}</Redacted> · </> : ""}
                          {item.quantidade_venda_item} un.
                        </p>
                        <p className="text-xs font-medium text-foreground shrink-0">
                          {formatarPreco(item.valor_venda_item)} / un.
                        </p>
                      </div>
                      {!item.id_produto && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">Sem vínculo com produto do sistema</p>
                      )}
                      {item.id_anuncio !== null && (
                        <Link
                          to={`/anuncios/editar/${item.id_anuncio}`}
                          onClick={() => setVendaNoModal(null)}
                          className="flex items-start gap-1 text-[11px] text-muted-foreground hover:text-primary hover:underline mt-1"
                        >
                          <span className="truncate font-mono">{item.codigo_anuncio_item}</span>
                          <ArrowSquareOut size={10} className="shrink-0 mt-0.5" />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="shrink-0 px-6 py-3 border-t border-border bg-muted flex justify-end">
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

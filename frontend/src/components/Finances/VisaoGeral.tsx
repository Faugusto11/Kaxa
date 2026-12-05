import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BellRinging,
  BellSimple,
  CaretUp,
  ChartLineUp,
  Info,
  LinkBreak,
  ListBullets,
  PlugsConnected,
  Target,
  Warning,
  XCircle,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import { cn } from "@/lib/utils";
import {
  ADITIVOS,
  INDICADORES,
  arredondarSugestao,
  formatarIndicador,
  formatarIndicadorCurto,
  formatarMoeda,
  formatarMoedaCurta,
  formatarNumero,
  formatarPercentual,
  indicador as dadosIndicador,
} from "@/lib/indicadores";
import GraficoLinha, { type LinhaReferencia, type SerieGrafico } from "./GraficoLinha";
import { useCoresGrafico } from "@/lib/coresGrafico";
import TabelaDesempenho from "./TabelaDesempenho";
import MapaRegioes from "./MapaRegioes";
import ModalCustosAusentes from "./ModalCustosAusentes";
import { ModalFormAlerta, ModalListaAlertas, type RascunhoAlerta, type RecorteAlertas } from "./Alertas";
import { precisaDeAtencao } from "@/lib/alertas";
import { descreverAlerta } from "@/lib/alertas";
import { useNotificacoes } from "@/Context/NotificacoesContext";
import type { PeriodoModel } from "@/model/periodoModel";
import type {
  AgrupamentoLucroModel,
  GraoSerieModel,
  ItemCustoAusenteModel,
  LinhaRankingLucroModel,
  ResumoFinanceiroModel,
  VisaoGeralModel,
} from "@/model/financeiroModel";
import type { AlertaModel, IndicadorAlerta, ValoresJanelasModel } from "@/model/alertaModel";

// ---------- Período e grão ----------

const diasDoIntervalo = (de: string, ate: string) => {
  const [a, b] = [new Date(`${de}T00:00`), new Date(`${ate}T00:00`)];
  return Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
};

// Ponto do gráfico: 2 h no último dia, dia na semana e no mês, mês em "Todo o período".
const graoDoPeriodo = (p: PeriodoModel): GraoSerieModel => {
  if (p.preset === "dia") return "hora2";
  if (p.preset === "semana" || p.preset === "mes") return "dia";
  if (p.preset === "tudo" || !p.de) return "mes";
  const dias = diasDoIntervalo(p.de, p.ate || new Date().toISOString().slice(0, 10));
  return dias <= 1 ? "hora2" : dias <= 92 ? "dia" : "mes";
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloBalde = (balde: string, grao: GraoSerieModel) => {
  const [data, hora] = balde.split(" ");
  const [ano, mes, dia] = data.split("-");
  if (grao === "hora2") return `${hora.slice(0, 2)}h`;
  if (grao === "dia") return `${dia}/${mes}`;
  return `${MESES[Number(mes) - 1]}/${ano.slice(2)}`;
};

const DESCRICAO_GRAO: Record<GraoSerieModel, string> = { hora2: "a cada 2 horas", dia: "por dia", mes: "por mês" };
const ROTULO_ANTERIOR: Record<PeriodoModel["preset"], string> = {
  dia: "dia anterior",
  semana: "semana anterior",
  mes: "mês anterior",
  personalizado: "período anterior",
  tudo: "",
};

// Mais vendidos: no mês, blocos de 5 dias; no dia, blocos de 4 horas.
const tamanhoDoBloco = (grao: GraoSerieModel, pontos: number) => (grao === "hora2" ? 2 : grao === "dia" && pontos > 14 ? 5 : 1);
const emBlocos = <T,>(valores: T[], bloco: number, somar: (fatia: T[]) => number) =>
  Array.from({ length: Math.ceil(valores.length / bloco) }, (_, i) => somar(valores.slice(i * bloco, i * bloco + bloco)));

// ---------- Imagens ----------

// Venda manual e item sem anúncio: a mesma imagem para qualquer categoria.
const ImagemPadrao = () => (
  <svg viewBox="0 0 64 64" className="size-full block" aria-hidden>
    <rect width="64" height="64" className="fill-muted" />
    <g fill="none" className="stroke-muted-foreground" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M15 27 L19 15 H45 L49 27" />
      <path d="M15 27 H49 C49 31 46 33 43 33 C40 33 37.5 31 37.5 27 C37.5 31 35 33 32 33 C29 33 26.5 31 26.5 27 C26.5 31 24 33 21 33 C18 33 15 31 15 27Z" />
      <path d="M18 33 V50 H46 V33" />
      <path d="M28 50 V41 H36 V50" />
    </g>
  </svg>
);

const CHAVE_OUTROS = "__outros";

const Miniatura = ({ src, pilha, pequena }: { src: string | null; pilha?: boolean; pequena?: boolean }) => {
  const [falhou, setFalhou] = useState(false);
  const conteudo =
    src && !falhou ? <img src={src} alt="" loading="lazy" onError={() => setFalhou(true)} className="size-full object-cover" /> : <ImagemPadrao />;
  const tamanho = pequena ? "size-9" : "size-10";
  if (!pilha) return <div className={cn(tamanho, "shrink-0 rounded-lg overflow-hidden border border-border bg-background")}>{conteudo}</div>;
  return (
    <div className={cn("relative shrink-0", tamanho)}>
      <div className="absolute inset-0 translate-x-[3px] -translate-y-[3px] rounded-lg border border-border bg-muted" />
      <div className="relative size-full rounded-lg overflow-hidden border border-border bg-background">{conteudo}</div>
    </div>
  );
};

// ---------- Seções recolhíveis (lembradas por navegador) ----------

const CHAVE_RECOLHIDAS = "financeiro-secoes-recolhidas";
const lerRecolhidas = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_RECOLHIDAS) || "[]");
  } catch {
    return [];
  }
};

// Vendas canceladas já vistas e anúncios sem vínculo ignorados, por navegador como as seções recolhidas.
// shortcut: em outro aparelho o aviso volta até ser visto lá; para valer em todos, gravar no banco.
const CHAVE_CANCELADAS_VISTAS = "financeiro-canceladas-vistas";
const CHAVE_SEM_VINCULO_IGNORADOS = "financeiro-sem-vinculo-ignorados";
const lerIds = (chave: string): number[] => {
  try {
    const lidos: unknown = JSON.parse(localStorage.getItem(chave) || "[]");
    return Array.isArray(lidos) ? lidos : [];
  } catch {
    return [];
  }
};
const useIdsIgnorados = (chave: string) => {
  const [ids, setIds] = useState(() => lerIds(chave));
  const ignorar = useCallback(
    (novos: number[]) => {
      const todos = [...new Set([...lerIds(chave), ...novos])];
      setIds(todos);
      try {
        localStorage.setItem(chave, JSON.stringify(todos));
      } catch {
        // Sem armazenamento, vale só até recarregar a página.
      }
    },
    [chave],
  );
  return [ids, ignorar] as const;
};

const BotaoRecolher = ({ recolhida, onClick }: { recolhida: boolean; onClick: () => void }) => (
  <button
    onClick={onClick}
    title={recolhida ? "Expandir" : "Recolher"}
    aria-expanded={!recolhida}
    className="p-1.5 -m-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
  >
    <CaretUp size={16} className={cn("transition-transform", recolhida && "rotate-180")} />
  </button>
);

// ---------- Componentes pequenos ----------

const Sparkline = ({ valores, cor }: { valores: (number | null)[]; cor: string }) => {
  const v = valores.map((x) => x ?? 0);
  const max = Math.max(...v, 1);
  const pontos = v
    .map((y, i) => `${((i / Math.max(1, v.length - 1)) * 80).toFixed(1)},${(22 - (y / max) * 20).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 80 24" className="w-16 h-6 shrink-0 mb-1" preserveAspectRatio="none" aria-hidden>
      <polyline points={pontos} fill="none" stroke={cor} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

const Variacao = ({ atual, anterior, rotulo }: { atual: number; anterior: number | null; rotulo: string }) => {
  if (anterior === null) return <span className="text-[11px] text-muted-foreground">Desde o início</span>;
  if (!anterior) return <span className="text-[11px] text-muted-foreground">Sem base anterior</span>;
  const delta = ((atual - anterior) / Math.abs(anterior)) * 100;
  const sobe = delta >= 0;
  const Seta = sobe ? ArrowUpRight : ArrowDownRight;
  return (
    <>
      <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-semibold", sobe ? "text-primary" : "text-destructive")}>
        <Seta size={11} weight="bold" />
        {formatarPercentual(Math.abs(delta))}
      </span>
      <span className="text-[11px] text-muted-foreground"> vs {rotulo}</span>
    </>
  );
};

type ItemAtencao = { chave: string; icone: typeof Warning; classe: string; texto: string; acao: string; executar: () => void; link?: string; ignorar?: () => void };

// ---------- Tela ----------

export default function VisaoGeral({
  periodo,
  mlConectado,
  recorteAlertas,
  onRecorteAlertas,
}: {
  periodo: PeriodoModel;
  mlConectado: boolean | null;
  // O que a lista de alertas mostra; null com ela fechada.
  recorteAlertas: RecorteAlertas | null;
  onRecorteAlertas: (recorte: RecorteAlertas | null) => void;
}) {
  const cores = useCoresGrafico();
  const { versao } = useNotificacoes();
  const grao = graoDoPeriodo(periodo);

  const [visao, setVisao] = useState<VisaoGeralModel | null>(null);
  const [resumo, setResumo] = useState<ResumoFinanceiroModel | null>(null);
  const [top, setTop] = useState<LinhaRankingLucroModel[]>([]);
  const [alertas, setAlertas] = useState<AlertaModel[]>([]);
  const [valores, setValores] = useState<ValoresJanelasModel | null>(null);
  const [itensCustoAusente, setItensCustoAusente] = useState<ItemCustoAusenteModel[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [kpi, setKpi] = useState<IndicadorAlerta>("faturamento");
  const [vistaPrincipal, setVistaPrincipal] = useState<"periodo" | "regioes">("periodo");
  const [agrupTop, setAgrupTop] = useState<"anuncio" | "produto" | "categoria">("produto");
  const [metricaTop, setMetricaTop] = useState<"unidades" | "faturamento">("unidades");
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const [recolhidas, setRecolhidas] = useState<string[]>(lerRecolhidas);

  const [atencaoAberta, setAtencaoAberta] = useState(false);
  const [canceladasVistas, marcarCanceladasVistas] = useIdsIgnorados(CHAVE_CANCELADAS_VISTAS);
  const [semVinculoIgnorados, ignorarSemVinculo] = useIdsIgnorados(CHAVE_SEM_VINCULO_IGNORADOS);
  const [custosAbertos, setCustosAbertos] = useState(false);
  const [tabelaAberta, setTabelaAberta] = useState(false);
  const [agrupTabela, setAgrupTabela] = useState<AgrupamentoLucroModel>("anuncio");
  const [linhasTabela, setLinhasTabela] = useState<LinhaRankingLucroModel[]>([]);
  const [carregandoTabela, setCarregandoTabela] = useState(false);
  const [rascunho, setRascunho] = useState<RascunhoAlerta | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; valor: number } | null>(null);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (periodo.de) p.set("data_de", periodo.de);
    if (periodo.ate) p.set("data_ate", periodo.ate);
    return p.toString();
  }, [periodo.de, periodo.ate]);

  // Só a carga mais recente grava na tela (troca rápida de período).
  const ultimaCarga = useRef(0);
  const carregar = useCallback(async () => {
    const carga = ++ultimaCarga.current;
    try {
      const pedir = async <T,>(url: string): Promise<T> => {
        const res = await fetch(url, { credentials: "include" });
        const dados = await res.json();
        if (!res.ok) throw new Error(dados.error ?? "Erro ao carregar o Financeiro.");
        return dados as T;
      };
      const [v, r, t, a, c] = await Promise.all([
        pedir<VisaoGeralModel>(`/api/financeiro/visao-geral?${params}&grao=${grao}`),
        pedir<ResumoFinanceiroModel>(`/api/financeiro/resumo?${params}`),
        pedir<{ linhas: LinhaRankingLucroModel[] }>(`/api/financeiro/lucro?${params}&agrupar_por=${agrupTop}&grao=${grao}`),
        pedir<{ alertas: AlertaModel[]; valores: ValoresJanelasModel }>("/api/alertas"),
        pedir<{ itens_com_custo_ausente: ItemCustoAusenteModel[] }>(`/api/financeiro/custos?${params}`),
      ]);
      if (carga !== ultimaCarga.current) return;
      setVisao(v);
      setResumo(r);
      setTop(t.linhas);
      setAlertas(a.alertas);
      setValores(a.valores);
      setItensCustoAusente(c.itens_com_custo_ausente ?? []);
    } catch (err) {
      if (carga === ultimaCarga.current) toast.error(err instanceof Error ? err.message : "Erro ao carregar o Financeiro.");
    } finally {
      if (carga === ultimaCarga.current) setCarregando(false);
    }
  }, [params, grao, agrupTop]);

  // A notificação ao vivo (venda nova, alerta disparado) também recarrega os números.
  useEffect(() => {
    const t = setTimeout(carregar, 300);
    return () => clearTimeout(t);
  }, [carregar, versao]);

  useEffect(() => {
    if (!tabelaAberta) return;
    let cancelado = false;
    setCarregandoTabela(true);  
    fetch(`/api/financeiro/lucro?${params}&agrupar_por=${agrupTabela}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => !cancelado && setLinhasTabela(d.linhas ?? []))
      .catch(() => toast.error("Erro ao carregar a tabela."))
      .finally(() => !cancelado && setCarregandoTabela(false));
    return () => {
      cancelado = true;
    };
  }, [tabelaAberta, agrupTabela, params, versao]);

  // Troca de período ou de agrupamento traz outros itens: as linhas escondidas não valem mais.
  useEffect(() => setOcultos(new Set()), [params, agrupTop]);  

  useEffect(() => {
    if (!menu) return;
    const fechar = () => setMenu(null);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("click", fechar);
    window.addEventListener("scroll", fechar, true);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("click", fechar);
      window.removeEventListener("scroll", fechar, true);
      window.removeEventListener("keydown", tecla);
    };
  }, [menu]);

  const alternarSecao = (secao: string) =>
    setRecolhidas((atual) => {
      const nova = atual.includes(secao) ? atual.filter((s) => s !== secao) : [...atual, secao];
      try {
        localStorage.setItem(CHAVE_RECOLHIDAS, JSON.stringify(nova));
      } catch {
        // Sem persistência a seção só não fica lembrada na próxima visita.
      }
      return nova;
    });

  // ---------- Derivados ----------

  const rotulos = useMemo(() => (visao ? visao.baldes.map((b) => rotuloBalde(b, visao.grao)) : []), [visao]);

  const serieDe = useCallback(
    (ind: IndicadorAlerta, pontos: VisaoGeralModel["atual"]) =>
      pontos.map((p) => (ind === "ticket" ? (p.vendas ? p.faturamento / p.vendas : null) : p[ind])),
    [],
  );

  // Dias cobertos pelo período, para escalar metas mensais e diárias ao total do período.
  const diasDoPeriodo = visao ? (visao.grao === "hora2" ? 1 : visao.grao === "dia" ? visao.baldes.length : visao.baldes.length * 30) : 1;
  const metaDe = (ind: IndicadorAlerta) => alertas.find((a) => a.condicao === "meta" && a.indicador === ind);
  const metaDoPeriodo = (a: AlertaModel) => {
    if (!ADITIVOS.includes(a.indicador)) return a.valor;
    return a.janela === "dia" ? a.valor * diasDoPeriodo : (a.valor * diasDoPeriodo) / 30;
  };
  // Meta de um ponto do gráfico: só existe com o ponto em dia ou mês.
  const metaPorPonto = (a: AlertaModel) => {
    if (!ADITIVOS.includes(a.indicador)) return a.valor;
    if (!visao || visao.grao === "hora2") return null;
    if (visao.grao === a.janela) return a.valor;
    return visao.grao === "dia" ? a.valor / 30 : a.valor * 30;
  };

  // No gráfico, o lucro é por unidade vendida: o total só repetiria o desenho do faturamento.
  // Metas e alertas de lucro são sobre o total, então não viram linha nele.
  const porUnidade = kpi === "lucro";
  const serieDoGrafico = useCallback(
    (pontos: VisaoGeralModel["atual"]) =>
      kpi === "lucro" ? pontos.map((p) => (p.unidades ? p.lucro / p.unidades : null)) : serieDe(kpi, pontos),
    [kpi, serieDe],
  );

  const media = useMemo(() => {
    if (!visao) return 0;
    if (kpi === "lucro") return visao.totais.lucro / Math.max(1, visao.totais.unidades);
    if (kpi === "ticket") return visao.totais.ticket;
    return visao.totais[kpi] / Math.max(1, visao.baldes.length);
  }, [visao, kpi]);

  const seriesPrincipais = useMemo<SerieGrafico[]>(() => {
    if (!visao) return [];
    const rotuloAtual = "Período";
    return [
      { rotulo: rotuloAtual, dados: serieDoGrafico(visao.atual), cor: cores.primaria, preenchida: true },
      ...(visao.anterior
        ? [{ rotulo: ROTULO_ANTERIOR[periodo.preset] || "Anterior", dados: serieDoGrafico(visao.anterior), cor: cores.anterior, tracejada: true }]
        : []),
    ];
  }, [visao, cores, periodo.preset, serieDoGrafico]);

  const linhasPrincipais = useMemo<LinhaReferencia[]>(() => {
    if (!visao) return [];
    const linhas: LinhaReferencia[] = [];
    for (const a of alertas.filter((x) => x.indicador === kpi && !porUnidade)) {
      if (a.condicao === "meta") {
        const v = metaPorPonto(a);
        if (v !== null) linhas.push({ valor: v, cor: cores.frente, corTexto: cores.card, tracejado: [6, 4], rotulo: `Meta ${formatarIndicadorCurto(kpi, v)}` });
      } else if (a.janela === visao.grao) {
        // Alerta só vira linha quando a janela dele é o ponto do gráfico (alerta diário no gráfico por dia).
        linhas.push({ valor: a.valor, cor: cores.alerta, corTexto: "#fff", tracejado: [2, 3], rotulo: `Alerta ${formatarIndicadorCurto(kpi, a.valor)}` });
      }
    }
    linhas.push({ valor: media, cor: cores.primaria, corTexto: "#fff", largura: 1, esquerda: true, rotulo: `Média ${formatarIndicadorCurto(kpi, media)}` });
    return linhas;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visao, alertas, kpi, cores, media]);

  const formatarEixoKpi = useCallback((v: number) => formatarIndicadorCurto(kpi, v), [kpi]);
  const formatarValorKpi = useCallback((v: number) => formatarIndicador(kpi, v), [kpi]);

  // Mais vendidos
  const chaveMetrica = metricaTop === "unidades" ? "quantidade_vendida" : "faturamento";
  // Os 5 primeiros e, depois deles, uma linha "Outros" somando o resto — sem ela o que não entrou no
  // ranking sumia do gráfico e a soma das linhas não batia com o período.
  const linhasTop = useMemo(() => {
    const vendidos = [...top].sort((a, b) => b[chaveMetrica] - a[chaveMetrica]).filter((l) => l[chaveMetrica] > 0);
    const primeiros = vendidos.slice(0, 5);
    const resto = vendidos.slice(5);
    if (!resto.length) return primeiros;
    const somar = (campo: "quantidade_vendida" | "faturamento") => resto.reduce((s, l) => s + l[campo], 0);
    const outros: LinhaRankingLucroModel = {
      ...resto[0],
      chave: CHAVE_OUTROS,
      rotulo: `Outros (${resto.length} ${resto.length === 1 ? "item" : "itens"})`,
      id_anuncio: null,
      imagem: null,
      quantidade_vendida: somar("quantidade_vendida"),
      faturamento: somar("faturamento"),
      serie: (resto[0].serie ?? []).map((_, i) => ({
        unidades: resto.reduce((s, l) => s + (l.serie?.[i]?.unidades ?? 0), 0),
        faturamento: resto.reduce((s, l) => s + (l.serie?.[i]?.faturamento ?? 0), 0),
      })),
    };
    return [...primeiros, outros];
  }, [top, chaveMetrica]);
  // A cor segue o item (ordem estável pela chave), não a posição no ranking; "Outros" fica neutro.
  const corDe = useMemo(() => {
    const ordem = linhasTop.map((l) => l.chave).filter((c) => c !== CHAVE_OUTROS).sort();
    return (chave: string) => (chave === CHAVE_OUTROS ? cores.anterior : cores.paleta[ordem.indexOf(chave) % cores.paleta.length]);
  }, [linhasTop, cores]);
  const bloco = visao ? tamanhoDoBloco(visao.grao, visao.baldes.length) : 1;
  const rotulosTop = useMemo(
    () =>
      bloco === 1
        ? rotulos
        : emBlocos(rotulos, bloco, () => 0).map((_, i) => {
            const inicio = rotulos[i * bloco];
            return visao?.grao === "hora2" ? `${inicio}–${String(Number(inicio.slice(0, 2)) + 4).padStart(2, "0")}h` : inicio;
          }),
    [rotulos, bloco, visao],
  );
  const seriesTop = useMemo<SerieGrafico[]>(
    () =>
      linhasTop.map((l) => ({
        rotulo: l.rotulo,
        dados: emBlocos(l.serie ?? [], bloco, (fatia) => fatia.reduce((s, p) => s + (metricaTop === "unidades" ? p.unidades : p.faturamento), 0)),
        cor: corDe(l.chave),
        oculta: ocultos.has(l.chave),
        pontos: true,
      })),
    [linhasTop, bloco, metricaTop, corDe, ocultos],
  );
  const totalMetrica = top.reduce((s, l) => s + l[chaveMetrica], 0);
  const formatarMetricaTop = metricaTop === "unidades" ? formatarNumero : formatarMoeda;
  const formatarEixoTop = metricaTop === "unidades" ? formatarNumero : formatarMoedaCurta;

  // Faixa de atenção
  const itensAtencao = useMemo<ItemAtencao[]>(() => {
    if (!visao) return [];
    const itens: ItemAtencao[] = [];
    const disparados = alertas.filter(precisaDeAtencao);
    if (disparados.length) {
      const [a] = disparados;
      const nome = a.nome ?? dadosIndicador(a.indicador).rotulo;
      const unico =
        a.condicao === "abaixo"
          ? `${nome}: ${formatarIndicador(a.indicador, a.valor_atual)}, abaixo de ${formatarIndicador(a.indicador, a.valor)}`
          : `${nome}: ${formatarPercentual((a.valor_atual / a.valor) * 100)} de ${formatarIndicador(a.indicador, a.valor)}`;
      itens.push({
        chave: "alertas",
        icone: BellRinging,
        classe: "bg-warning text-warning-foreground",
        texto: disparados.length === 1 ? unico : `${disparados.length} alertas disparados`,
        acao: disparados.length === 1 ? "Ver alerta" : "Ver alertas",
        executar: () => onRecorteAlertas(disparados.length === 1 ? a.id : "disparados"),
      });
    }
    const { itens_com_custo_ausente: semCusto, anuncios_sem_vinculo, vendas_canceladas } = visao.atencao;
    if (semCusto)
      itens.push({
        chave: "custo",
        icone: Warning,
        classe: "bg-warning text-warning-foreground",
        texto: `${semCusto} ${semCusto === 1 ? "item vendido sem custo" : "itens vendidos sem custo"} cadastrado`,
        acao: "Ver itens",
        executar: () => setCustosAbertos(true),
      });
    const idsSemVinculo = anuncios_sem_vinculo.filter((id) => !semVinculoIgnorados.includes(id));
    const semVinculo = idsSemVinculo.length;
    if (semVinculo)
      itens.push({
        chave: "vinculo",
        icone: LinkBreak,
        classe: "bg-muted text-muted-foreground",
        texto: `${semVinculo} ${semVinculo === 1 ? "anúncio vendeu" : "anúncios venderam"} sem produto vinculado`,
        acao: "Vincular",
        executar: () => {},
        ignorar: () => ignorarSemVinculo(idsSemVinculo),
        link: "/anuncios",
      });
    const idsCanceladas = vendas_canceladas.filter((id) => !canceladasVistas.includes(id));
    const canceladas = idsCanceladas.length;
    if (canceladas)
      itens.push({
        chave: "canceladas",
        icone: XCircle,
        classe: "bg-destructive/10 text-destructive",
        texto: `${canceladas} ${canceladas === 1 ? "venda cancelada" : "vendas canceladas"} no período`,
        acao: "Ver vendas",
        executar: () => marcarCanceladasVistas(idsCanceladas),
        ignorar: () => marcarCanceladasVistas(idsCanceladas),
        link: `/financeiro?aba=vendas&status=cancelado&periodo=${periodo.preset}${periodo.de ? `&de=${periodo.de}` : ""}${periodo.ate ? `&ate=${periodo.ate}` : ""}`,
      });
    return itens;
  }, [visao, alertas, periodo, canceladasVistas, marcarCanceladasVistas, semVinculoIgnorados, ignorarSemVinculo, onRecorteAlertas]);

  // ---------- Ações ----------

  const abrirNovoAlerta = (parcial?: Partial<RascunhoAlerta>) => {
    onRecorteAlertas(null);
    // Sem valor sugerido: quem define a meta ou o limite é o usuário. Só o botão direito no gráfico
    // traz o valor do ponto que ele mesmo clicou.
    setRascunho({ nome: null, indicador: kpi, condicao: "meta", valor: Number.NaN, janela: "mes", aviso_percentual: 100, ...parcial });
  };

  const abrirMenu = useCallback((valor: number, e: MouseEvent) => {
    setMenu({ x: Math.min(e.clientX, window.innerWidth - 300), y: Math.min(e.clientY, window.innerHeight - 160), valor });
  }, []);

  // ---------- Render ----------

  if (!carregando && visao && resumo && visao.totais.vendas === 0 && resumo.total_compras === 0 && periodo.preset === "tudo") {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center gap-4">
        <div className="bg-muted text-muted-foreground p-5 rounded-full">
          <ChartLineUp size={32} />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-foreground">{mlConectado === false ? "Conecte a conta do Mercado Livre" : "Ainda não há vendas registradas"}</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            {mlConectado === false
              ? "As vendas vêm da conta do Mercado Livre. Conecte a conta em Configurações para ver os dados aqui."
              : "Faturamento, custos e lucro aparecem aqui assim que houver vendas."}
          </p>
        </div>
        {mlConectado === false && (
          <Link to="/configuracoes?aba=conexoes">
            <Button>
              <PlugsConnected size={17} />
              Ir para Configurações
            </Button>
          </Link>
        )}
      </div>
    );
  }

  if (!visao || !resumo) {
    return (
      <div className="flex justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const rotuloAnterior = ROTULO_ANTERIOR[periodo.preset];
  const tituloGrafico = porUnidade ? "Lucro médio por unidade" : dadosIndicador(kpi).rotulo;
  const recolhidaPrincipal = recolhidas.includes("principal");
  const porRegiao = vistaPrincipal === "regioes";
  const recolhidaTop = recolhidas.includes("top");
  const pManual = visao.totais.faturamento ? (visao.origem.manual.faturamento / visao.totais.faturamento) * 100 : 0;

  return (
    <>
      {itensAtencao.length > 0 && (
        <button
          type="button"
          onClick={() => {
            // Só alertas: vai direto à lista deles.
            if (itensAtencao.length === 1 && itensAtencao[0].chave === "alertas") itensAtencao[0].executar();
            else setAtencaoAberta(true);
          }}
          className="flex items-center gap-3 rounded-xl border border-warning bg-warning/10 px-4 py-3 mb-4 w-full text-left cursor-pointer hover:bg-warning/20 transition-colors"
        >
          <Warning size={18} weight="fill" className="text-warning-foreground shrink-0" />
          <span className="flex-1 text-sm text-warning-foreground">
            <b className="font-semibold">
              {itensAtencao.length} {itensAtencao.length === 1 ? "ponto precisa" : "pontos precisam"} de atenção
            </b>
            <span className="hidden md:inline">
              {" · "}
              {itensAtencao
                .slice(0, 2)
                .map((i) => i.texto)
                .join(" · ")}
              {itensAtencao.length > 2 ? "…" : ""}
            </span>
          </span>
          <span className="text-sm font-medium text-warning-foreground underline whitespace-nowrap">Ver tudo</span>
        </button>
      )}

      {/* KPIs: clicar troca a métrica do gráfico principal */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        {INDICADORES.map((ind) => {
          const ativo = kpi === ind.chave;
          const valor = visao.totais[ind.chave];
          const meta = metaDe(ind.chave);
          const alvo = meta ? metaDoPeriodo(meta) : 0;
          const feito = alvo ? (valor / alvo) * 100 : 0;
          const lucro = ind.chave === "lucro";
          return (
            <button
              key={ind.chave}
              type="button"
              aria-pressed={ativo}
              onClick={() => {
                setKpi(ind.chave);
                setVistaPrincipal("periodo");
              }}
              className={cn(
                "flex flex-col justify-start text-left rounded-xl border bg-card p-4 transition-colors cursor-pointer",
                ativo ? "border-primary ring-1 ring-primary" : "border-border hover:border-muted-foreground/40",
                lucro && "col-span-2 lg:col-span-1",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className={cn("text-xs font-medium", ativo ? "text-primary-soft-foreground" : "text-muted-foreground")}>{ind.rotulo}</span>
              </span>
              <span className={cn("tabular-nums text-xl md:text-2xl font-bold mt-2", lucro && (valor >= 0 ? "text-primary" : "text-destructive"))}>
                {formatarIndicador(ind.chave, valor)}
              </span>
              <span className="flex items-end justify-between gap-2 mt-1.5">
                <span className="leading-tight">
                  <Variacao atual={valor} anterior={visao.totais_anterior ? visao.totais_anterior[ind.chave] : null} rotulo={rotuloAnterior} />
                  {lucro && (
                    <span className="block text-[11px] text-muted-foreground">
                      margem {formatarPercentual(visao.totais.faturamento ? (visao.totais.lucro / visao.totais.faturamento) * 100 : 0)}
                    </span>
                  )}
                </span>
                <Sparkline valores={serieDe(ind.chave, visao.atual)} cor={ativo ? cores.primaria : cores.anterior} />
              </span>
              {meta && (
                <span className="block mt-2.5" title={descreverAlerta(meta)}>
                  <span className="block h-1 rounded-full bg-muted overflow-hidden">
                    <span className={cn("block h-full rounded-full", feito >= 100 ? "bg-primary" : "bg-foreground/60")} style={{ width: `${Math.min(100, feito)}%` }} />
                  </span>
                  <span className="text-[10px] text-muted-foreground mt-1 flex justify-between">
                    <span className="flex items-center gap-0.5">
                      <Target size={10} /> Meta {formatarIndicadorCurto(ind.chave, alvo)}
                    </span>
                    <span className={cn("tabular-nums font-semibold", feito >= 100 ? "text-primary" : "text-foreground")}>{formatarPercentual(feito)}</span>
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <section className={cn("lg:col-span-2 rounded-xl border border-border bg-card p-4 md:p-5 min-w-0", recolhidaPrincipal ? "self-start" : "flex flex-col")}>
          <div className={cn("flex flex-wrap items-start justify-between gap-3", !recolhidaPrincipal && "mb-4")}>
            <div>
              <h2 className="text-lg font-semibold leading-tight">
                {porRegiao ? "Faturamento por região" : `${tituloGrafico} ${DESCRICAO_GRAO[visao.grao]}`}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {porRegiao
                  ? "Estado de entrega das vendas pagas"
                  : porUnidade
                    ? "Lucro dividido pelas unidades vendidas"
                    : "Botão direito no gráfico cria uma meta ou um alerta"}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <SeletorSegmentado
                tamanho="pequeno"
                valor={vistaPrincipal}
                onChange={setVistaPrincipal}
                opcoes={[
                  { valor: "periodo", rotulo: "Período" },
                  { valor: "regioes", rotulo: "Regiões" },
                ]}
              />
              <div className={cn("hidden items-center gap-4 text-xs text-muted-foreground", !porRegiao && "sm:flex")}>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-0.5 rounded" style={{ background: cores.primaria }} />
                  Período
                </span>
                {visao.anterior && (
                  <span className="flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-dashed" style={{ borderColor: cores.anterior }} />
                    {rotuloAnterior[0].toUpperCase() + rotuloAnterior.slice(1)}
                  </span>
                )}
              </div>
              <BotaoRecolher recolhida={recolhidaPrincipal} onClick={() => alternarSecao("principal")} />
            </div>
          </div>
          {!recolhidaPrincipal && (
            // O gráfico estica até a altura da coluna ao lado; o absolute impede o canvas de empurrar a linha.
            <div className="relative flex-1 min-h-[280px]">
              {porRegiao ? (
                <MapaRegioes regioes={visao.regioes} cores={cores} />
              ) : (
              <div className="absolute inset-0">
              <GraficoLinha
                rotulos={rotulos}
                series={seriesPrincipais}
                linhas={linhasPrincipais}
                formatarEixo={formatarEixoKpi}
                formatarValor={formatarValorKpi}
                rotuloAcessivel={`Evolução de ${tituloGrafico.toLowerCase()} no período`}
                onMenu={abrirMenu}
              />
              </div>
              )}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-card p-4 md:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold leading-tight">Resultado de caixa</h2>
              <span title="Faturamento − tarifa e frete do ML − compras de estoque do período">
                <Info size={16} className="text-muted-foreground" />
              </span>
            </div>
            <p className={cn("tabular-nums text-2xl font-bold mt-3", resumo.resultado_caixa >= 0 ? "text-primary" : "text-destructive")}>
              {formatarMoeda(resumo.resultado_caixa)}
            </p>
            <div className="mt-4 space-y-2.5 text-sm">
              <div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Faturamento</span>
                  <span className="tabular-nums font-medium">{formatarMoeda(resumo.faturamento)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted mt-1.5">
                  <div className="h-full rounded-full bg-primary" style={{ width: resumo.faturamento ? "100%" : "0%" }} />
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Custo de venda</span>
                <span className="tabular-nums font-medium">− {formatarMoeda(resumo.tarifas_ml)}</span>
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Compras de estoque <span className="text-[11px]">· {resumo.total_compras}</span>
                  </span>
                  <span className="tabular-nums font-medium">− {formatarMoeda(resumo.custo_compras)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-muted-foreground/50"
                    style={{ width: `${Math.min(100, resumo.faturamento ? (resumo.custo_compras / resumo.faturamento) * 100 : resumo.custo_compras ? 100 : 0)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4 md:p-5">
            <h2 className="text-lg font-semibold leading-tight mb-4">Origem das vendas</h2>
            <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5 bg-muted">
              <div className="bg-primary" style={{ width: `${visao.totais.faturamento ? 100 - pManual : 0}%` }} />
              <div className="bg-muted-foreground/45" style={{ width: `${pManual}%` }} />
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {(
                [
                  ["Mercado Livre", "bg-primary", visao.origem.mercado_livre, visao.totais.faturamento ? 100 - pManual : 0],
                  ["Venda manual", "bg-muted-foreground/45", visao.origem.manual, pManual],
                ] as const
              ).map(([rotulo, cor, dados, parte]) => (
                <div key={rotulo} className="flex items-center gap-3">
                  <span className={cn("size-2.5 rounded-sm shrink-0", cor)} />
                  <span className="flex-1">
                    {rotulo} <span className="text-[11px] text-muted-foreground">· {dados.vendas}</span>
                  </span>
                  <span className="tabular-nums text-muted-foreground text-xs">{formatarPercentual(parte)}</span>
                  <span className="tabular-nums font-medium w-28 text-right">{formatarMoeda(dados.faturamento)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Mais vendidos: linhas no tempo + ranking que serve de legenda */}
      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-5 py-4 md:py-5">
          <div>
            <h2 className="text-lg font-semibold leading-tight">Mais vendidos</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Os 5 primeiros do período,{" "}
              {visao.grao === "hora2" ? "a cada 4 horas" : bloco === 5 ? "a cada 5 dias" : DESCRICAO_GRAO[visao.grao]}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SeletorSegmentado
              valor={agrupTop}
              onChange={setAgrupTop}
              opcoes={[
                { valor: "anuncio", rotulo: "Anúncio" },
                { valor: "produto", rotulo: "Produto" },
                { valor: "categoria", rotulo: "Categoria" },
              ]}
            />
            <SeletorSegmentado
              valor={metricaTop}
              onChange={setMetricaTop}
              opcoes={[
                { valor: "unidades", rotulo: "Unidades" },
                { valor: "faturamento", rotulo: "Faturamento" },
              ]}
            />
            <span className="ml-2">
              <BotaoRecolher recolhida={recolhidaTop} onClick={() => alternarSecao("top")} />
            </span>
          </div>
        </div>
        {!recolhidaTop && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 px-4 md:px-5 pb-4 md:pb-5">
              <div className="lg:col-span-3 h-[300px] min-w-0">
                {linhasTop.length ? (
                  <GraficoLinha
                    rotulos={rotulosTop}
                    series={seriesTop}
                    formatarEixo={formatarEixoTop}
                    formatarValor={formatarMetricaTop}
                    rotuloAcessivel="Mais vendidos ao longo do período"
                  />
                ) : (
                  <p className="h-full flex items-center justify-center text-sm text-muted-foreground">Nenhuma venda no período.</p>
                )}
              </div>
              <ul className="lg:col-span-2 divide-y divide-border -my-2">
                {linhasTop.map((l, i) => {
                  const oculto = ocultos.has(l.chave);
                  const parte = totalMetrica ? (l[chaveMetrica] / totalMetrica) * 100 : 0;
                  return (
                    <li key={l.chave}>
                      <button
                        type="button"
                        aria-pressed={!oculto}
                        title={oculto ? "Mostrar no gráfico" : "Esconder do gráfico"}
                        onClick={() =>
                          setOcultos((atual) => {
                            const novo = new Set(atual);
                            if (novo.has(l.chave)) novo.delete(l.chave);
                            else novo.add(l.chave);
                            return novo;
                          })
                        }
                        className={cn(
                          "w-full flex items-center gap-3 py-2 px-1 text-left cursor-pointer rounded-lg hover:bg-muted/60 transition-opacity",
                          oculto && "opacity-40",
                        )}
                      >
                        <span className="tabular-nums text-xs text-muted-foreground w-3">{l.chave === CHAVE_OUTROS ? "" : i + 1}</span>
                        <Miniatura src={l.imagem} pilha={agrupTop === "categoria" || l.chave === CHAVE_OUTROS} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium truncate">{l.rotulo}</span>
                          <span className="flex items-center gap-2 mt-1">
                            <span className="size-2 rounded-full shrink-0" style={{ background: corDe(l.chave) }} />
                            <span className="h-1 flex-1 rounded-full bg-muted">
                              <span className="block h-full rounded-full" style={{ width: `${parte}%`, background: corDe(l.chave) }} />
                            </span>
                            <span className="tabular-nums text-[11px] text-muted-foreground w-10 text-right">{formatarPercentual(parte)}</span>
                          </span>
                        </span>
                        <span className="text-right shrink-0 w-24">
                          <span className="block tabular-nums text-sm font-semibold">{formatarMetricaTop(l[chaveMetrica])}</span>
                          <span className="block tabular-nums text-[11px] text-muted-foreground">
                            {metricaTop === "unidades" ? formatarMoeda(l.faturamento) : `${formatarNumero(l.quantidade_vendida)} un.`}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="flex items-center justify-end gap-3 px-4 md:px-5 py-3 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setAgrupTabela(agrupTop);
                  setTabelaAberta(true);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline cursor-pointer"
              >
                Ver tabela completa <ArrowRight size={14} />
              </button>
            </div>
          </>
        )}
      </section>

      {/* Menu do gráfico (botão direito ou duplo clique) */}
      {menu && (
        <div
          role="menu"
          className="fixed z-[80] w-72 rounded-xl border border-border bg-card p-1 text-sm shadow-lg"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {porUnidade ? (
            // O valor clicado é por unidade e o alerta é sobre o lucro total: abre sem valor.
            <button
              role="menuitem"
              onClick={() => {
                setMenu(null);
                abrirNovoAlerta();
              }}
              className="flex w-full items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted cursor-pointer text-left"
            >
              <BellSimple size={16} className="text-muted-foreground" />
              Criar alerta de lucro total…
            </button>
          ) : visao.grao === "hora2" ? (
            <p className="px-2.5 py-2 text-xs text-muted-foreground">Mude para semana ou mês para marcar um valor no gráfico.</p>
          ) : (
            <button
              role="menuitem"
              onClick={() => {
                const valor = arredondarSugestao(menu.valor) || 1;
                setMenu(null);
                // Acima da média sugere meta; abaixo, piso.
                abrirNovoAlerta({ valor, condicao: valor >= media ? "meta" : "abaixo", janela: visao.grao === "mes" ? "mes" : "dia" });
              }}
              className="flex w-full items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted cursor-pointer text-left"
            >
              <BellSimple size={16} className="mt-0.5 text-muted-foreground" />
              <span>
                <span className="block">Criar alerta em {formatarIndicador(kpi, arredondarSugestao(menu.valor) || 1)}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {dadosIndicador(kpi).rotulo}
                  {ADITIVOS.includes(kpi) ? ` por ${visao.grao === "mes" ? "mês" : "dia"}` : ""} · meta, teto ou piso
                </span>
              </span>
            </button>
          )}
          <div className="border-t border-border my-1" />
          <button
            role="menuitem"
            onClick={() => {
              setMenu(null);
              onRecorteAlertas("todos");
            }}
            className="flex w-full items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-muted cursor-pointer text-left"
          >
            <ListBullets size={16} className="text-muted-foreground" />
            Ver alertas…
          </button>
        </div>
      )}

      <Dialog open={atencaoAberta} onOpenChange={setAtencaoAberta}>
        <DialogContent className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground">Precisa de atenção</DialogTitle>
            <p className="text-xs text-muted-foreground">O que distorce os números do período.</p>
          </DialogHeader>
          <ul className="divide-y divide-border px-6">
            {itensAtencao.map((item) => (
              <li key={item.chave} className="flex items-center gap-3 text-sm py-3.5">
                <span className={cn("size-8 rounded-lg flex items-center justify-center shrink-0", item.classe)}>
                  <item.icone size={16} />
                </span>
                <span className="flex-1 leading-snug">{item.texto}</span>
                {item.link ? (
                  <Link
                    to={item.link}
                    onClick={() => {
                      setAtencaoAberta(false);
                      item.executar();
                    }}
                    className="text-xs font-medium text-primary hover:underline whitespace-nowrap"
                  >
                    {item.acao}
                  </Link>
                ) : (
                  <button
                    onClick={() => {
                      setAtencaoAberta(false);
                      item.executar();
                    }}
                    className="text-xs font-medium text-primary hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {item.acao}
                  </button>
                )}
                {item.ignorar && (
                  <button
                    onClick={() => {
                      if (itensAtencao.length === 1) setAtencaoAberta(false);
                      item.ignorar?.();
                    }}
                    className="text-xs font-medium text-muted-foreground hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Ignorar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={tabelaAberta} onOpenChange={setTabelaAberta}>
        <DialogContent tamanho="grande" className="rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-base font-semibold text-foreground">Desempenho no período</DialogTitle>
          </DialogHeader>
          <div className="px-4 md:px-6 py-5">
            <TabelaDesempenho
              linhas={linhasTabela}
              carregando={carregandoTabela}
              agrupamento={agrupTabela}
              onAgrupamentoChange={setAgrupTabela}
              periodo={periodo}
            />
          </div>
        </DialogContent>
      </Dialog>

      <ModalCustosAusentes aberto={custosAbertos} onOpenChange={setCustosAbertos} itens={itensCustoAusente} onAplicado={carregar} />

      {recorteAlertas !== null && (
        <ModalListaAlertas
          onFechar={() => onRecorteAlertas(null)}
          alertas={alertas}
          recorte={recorteAlertas}
          onVerTodos={() => onRecorteAlertas("todos")}
          onEditar={(a) => {
            onRecorteAlertas(null);
            setRascunho(a);
          }}
          onNovo={() => abrirNovoAlerta()}
          onExcluido={carregar}
        />
      )}

      {rascunho && (
        <ModalFormAlerta
          key={rascunho.id ?? "novo"}
          rascunho={rascunho}
          valores={valores}
          onFechar={() => setRascunho(null)}
          onSalvo={() => {
            setRascunho(null);
            carregar();
          }}
        />
      )}
    </>
  );
}

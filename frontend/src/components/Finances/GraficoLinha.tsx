import { useEffect, useRef } from "react";
import {
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type Plugin,
} from "chart.js";
import { useCoresGrafico } from "@/lib/coresGrafico";

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip);
Chart.defaults.font.family = "'Inter Variable', 'Inter', sans-serif";

export type SerieGrafico = {
  rotulo: string;
  dados: (number | null)[];
  cor: string;
  tracejada?: boolean;
  preenchida?: boolean;
  oculta?: boolean;
  pontos?: boolean;
};

// Linha horizontal de referência (média, meta, alerta), com etiqueta na ponta.
export type LinhaReferencia = {
  valor: number;
  cor: string;
  corTexto: string;
  rotulo: string;
  tracejado?: number[];
  largura?: number;
  esquerda?: boolean;
};

const pluginLinhas: Plugin<"line"> = {
  id: "linhasReferencia",
  afterDatasetsDraw(grafico, _args, opcoes: { linhas?: LinhaReferencia[] }) {
    const { ctx, chartArea: area, scales } = grafico;
    for (const linha of opcoes.linhas ?? []) {
      const y = scales.y.getPixelForValue(linha.valor);
      if (y < area.top || y > area.bottom) continue;
      ctx.save();
      ctx.strokeStyle = linha.cor;
      ctx.lineWidth = linha.largura ?? 1.5;
      ctx.setLineDash(linha.tracejado ?? []);
      ctx.beginPath();
      ctx.moveTo(area.left, y);
      ctx.lineTo(area.right, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "600 11px 'Inter Variable', sans-serif";
      const largura = ctx.measureText(linha.rotulo).width + 12;
      const x = linha.esquerda ? area.left : area.right - largura;
      ctx.fillStyle = linha.cor;
      ctx.beginPath();
      ctx.roundRect(x, y - 19, largura, 17, 4);
      ctx.fill();
      ctx.fillStyle = linha.corTexto;
      ctx.fillText(linha.rotulo, x + 6, y - 7);
      ctx.restore();
    }
  },
};

export default function GraficoLinha({
  rotulos,
  series,
  linhas = [],
  formatarEixo,
  formatarValor,
  rotuloAcessivel,
  onMenu,
}: {
  rotulos: string[];
  series: SerieGrafico[];
  linhas?: LinhaReferencia[];
  formatarEixo: (valor: number) => string;
  formatarValor: (valor: number) => string;
  rotuloAcessivel: string;
  // Botão direito ou duplo clique: devolve o valor do eixo na altura clicada.
  onMenu?: (valor: number, evento: MouseEvent) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graficoRef = useRef<Chart<"line"> | null>(null);
  const cores = useCoresGrafico();

  useEffect(() => {
    if (!canvasRef.current) return;
    const contexto = canvasRef.current.getContext("2d");
    const gradiente = contexto?.createLinearGradient(0, 0, 0, 280);
    gradiente?.addColorStop(0, cores.primariaSuave);
    gradiente?.addColorStop(1, "rgba(0,0,0,0)");
    const maiorReferencia = Math.max(0, ...linhas.map((l) => l.valor * 1.12));

    const configuracao: ChartConfiguration<"line"> = {
      type: "line",
      data: {
        labels: rotulos,
        datasets: series.map((s) => ({
          label: s.rotulo,
          data: s.dados,
          borderColor: s.cor,
          backgroundColor: s.preenchida ? gradiente : s.cor,
          fill: !!s.preenchida,
          hidden: s.oculta,
          borderWidth: s.tracejada ? 1.5 : 2,
          borderDash: s.tracejada ? [5, 4] : [],
          cubicInterpolationMode: "monotone",
          pointRadius: s.pontos ? 3 : 0,
          pointHoverRadius: 5,
          pointBorderColor: cores.card,
          pointBorderWidth: 1.5,
          pointBackgroundColor: s.cor,
          spanGaps: true,
        })),
      },
      plugins: [pluginLinhas],
      options: {
        maintainAspectRatio: false,
        animation: document.documentElement.hasAttribute("data-modo-leve") ? false : undefined,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            grid: { display: false },
            border: { color: cores.borda },
            ticks: { color: cores.texto, font: { size: 11 }, maxRotation: 0, autoSkipPadding: 14 },
          },
          y: {
            beginAtZero: true,
            suggestedMax: maiorReferencia || undefined,
            grid: { color: cores.grade },
            border: { display: false },
            ticks: { color: cores.texto, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => formatarEixo(Number(v)) },
          },
        },
        plugins: {
          legend: { display: false },
          // @ts-expect-error opções do plugin local, fora da tipagem do Chart.js
          linhasReferencia: { linhas },
          tooltip: {
            backgroundColor: cores.card,
            borderColor: cores.borda,
            borderWidth: 1,
            titleColor: cores.frente,
            bodyColor: cores.frente,
            padding: 10,
            cornerRadius: 8,
            boxPadding: 4,
            usePointStyle: true,
            itemSort: (a, b) => Number(b.raw) - Number(a.raw),
            callbacks: {
              label: (c) => {
                const nome = c.dataset.label ?? "";
                return ` ${nome.length > 34 ? `${nome.slice(0, 33)}…` : nome}: ${c.raw == null ? "—" : formatarValor(Number(c.raw))}`;
              },
            },
          },
        },
      },
    };

    graficoRef.current?.destroy();
    graficoRef.current = new Chart(canvasRef.current, configuracao);
    return () => {
      graficoRef.current?.destroy();
      graficoRef.current = null;
    };
  }, [rotulos, series, linhas, cores, formatarEixo, formatarValor]);

  // No toque o Chart.js deixa o tooltip aberto até tocar de novo no gráfico; tocar fora fecha.
  useEffect(() => {
    const fechar = (e: PointerEvent) => {
      const grafico = graficoRef.current;
      if (!grafico || e.target === canvasRef.current || !grafico.getActiveElements().length) return;
      grafico.setActiveElements([]);
      grafico.tooltip?.setActiveElements([], { x: 0, y: 0 });
      grafico.update();
    };
    document.addEventListener("pointerdown", fechar);
    return () => document.removeEventListener("pointerdown", fechar);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !onMenu) return;
    const abrir = (e: MouseEvent) => {
      const grafico = graficoRef.current;
      if (!grafico) return;
      e.preventDefault();
      const y = e.clientY - canvas.getBoundingClientRect().top;
      onMenu(Math.max(0, grafico.scales.y.getValueForPixel(y) ?? 0), e);
    };
    canvas.addEventListener("contextmenu", abrir);
    canvas.addEventListener("dblclick", abrir);
    return () => {
      canvas.removeEventListener("contextmenu", abrir);
      canvas.removeEventListener("dblclick", abrir);
    };
  }, [onMenu]);

  return <canvas ref={canvasRef} role="img" aria-label={rotuloAcessivel} />;
}

import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/indicadores";
import type { CoresGrafico } from "@/lib/coresGrafico";
import type { VisaoGeralModel } from "@/model/financeiroModel";
import { ESTADOS_BRASIL, VIEWBOX_BRASIL } from "./mapaBrasil";

const NOMES: Record<string, string> = Object.fromEntries(ESTADOS_BRASIL.map((e) => [e.uf, e.nome]));
const EXTERIOR = "EX";
const SEM_REGIAO = "-";

type Linha = { chave: string; nome: string; faturamento: number; vendas: number };

// Faturamento por UF de entrega. Venda para fora do Brasil vira um ponto no mar, fora do mapa.
export default function MapaRegioes({ regioes, cores }: { regioes: VisaoGeralModel["regioes"]; cores: CoresGrafico }) {
  const [foco, setFoco] = useState<string | null>(null);

  // Qualquer sigla que não seja UF (o "EX" do envio, ou outra digitada na venda manual) conta como exterior.
  const linhas = new Map<string, Linha>();
  for (const r of regioes) {
    const chave = r.uf === null ? SEM_REGIAO : NOMES[r.uf] ? r.uf : EXTERIOR;
    const nome = chave === SEM_REGIAO ? "Sem região" : chave === EXTERIOR ? "Exterior" : NOMES[chave];
    const atual = linhas.get(chave) ?? { chave, nome, faturamento: 0, vendas: 0 };
    linhas.set(chave, { ...atual, faturamento: atual.faturamento + r.faturamento, vendas: atual.vendas + r.vendas });
  }
  const lista = [...linhas.values()].sort((a, b) => (a.chave === SEM_REGIAO ? 1 : b.chave === SEM_REGIAO ? -1 : b.faturamento - a.faturamento));
  const total = lista.reduce((s, l) => s + l.faturamento, 0);
  const maximo = Math.max(1, ...lista.filter((l) => l.chave !== SEM_REGIAO).map((l) => l.faturamento));
  // Raiz quadrada: com SP muito à frente, uma escala linear deixaria os outros estados quase iguais.
  const opacidade = (valor: number) => (valor > 0 ? 0.18 + 0.82 * Math.sqrt(valor / maximo) : 0);
  const exterior = linhas.get(EXTERIOR);
  const focada = foco ? linhas.get(foco) : undefined;

  if (!total) return <p className="text-sm text-muted-foreground m-auto">Nenhuma venda paga no período.</p>;

  return (
    <div className="absolute inset-0 flex flex-col sm:flex-row gap-4">
      <div className="relative flex-1 min-h-0 min-w-0">
        <p className="absolute top-0 left-0 text-xs leading-snug pointer-events-none" aria-live="polite">
          {foco ? (
            <>
              <span className="font-semibold text-foreground">{focada?.nome ?? NOMES[foco]}</span>
              <br />
              <span className="text-muted-foreground tabular-nums">
                {focada
                  ? `${formatarMoeda(focada.faturamento)} · ${formatarNumero(focada.vendas)} ${focada.vendas === 1 ? "venda" : "vendas"}`
                  : "Sem vendas"}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Passe o mouse num estado</span>
          )}
        </p>
        <svg viewBox={VIEWBOX_BRASIL} className="size-full" role="img" aria-label="Mapa do faturamento por estado de entrega">
          {ESTADOS_BRASIL.map((e) => {
            const valor = linhas.get(e.uf)?.faturamento ?? 0;
            return (
              <path
                key={e.uf}
                d={e.d}
                fill={valor ? cores.primaria : cores.grade}
                fillOpacity={valor ? opacidade(valor) : 1}
                stroke={cores.card}
                strokeWidth={0.6}
                strokeLinejoin="round"
                onMouseEnter={() => setFoco(e.uf)}
                onMouseLeave={() => setFoco(null)}
              />
            );
          })}
          {/* O contorno do estado em foco vem por cima para a borda não ficar escondida pelos vizinhos. */}
          {foco && NOMES[foco] && (
            <path d={ESTADOS_BRASIL.find((e) => e.uf === foco)!.d} fill="none" stroke={cores.frente} strokeWidth={1.4} pointerEvents="none" />
          )}
          {exterior && (
            <g onMouseEnter={() => setFoco(EXTERIOR)} onMouseLeave={() => setFoco(null)}>
              <circle
                cx={340}
                cy={340}
                r={11}
                fill={cores.primaria}
                fillOpacity={opacidade(exterior.faturamento)}
                stroke={foco === EXTERIOR ? cores.frente : cores.primaria}
                strokeWidth={foco === EXTERIOR ? 1.4 : 0.8}
                strokeDasharray="2 2"
              />
              <text x={340} y={364} textAnchor="middle" fontSize={10} fill={cores.texto}>
                Exterior
              </text>
            </g>
          )}
        </svg>
      </div>

      <ul className="sm:w-52 shrink-0 overflow-y-auto text-sm space-y-0.5 max-h-40 sm:max-h-none">
        {lista.map((l) => (
          <li
            key={l.chave}
            onMouseEnter={() => setFoco(l.chave)}
            onMouseLeave={() => setFoco(null)}
            className={cn("flex items-center gap-2 rounded-lg px-2 py-1", foco === l.chave && "bg-muted")}
          >
            <span
              className="size-2.5 shrink-0 rounded-sm"
              style={{ background: l.chave === SEM_REGIAO ? cores.anterior : cores.primaria, opacity: l.chave === SEM_REGIAO ? 1 : opacidade(l.faturamento) }}
            />
            <span className="flex-1 truncate" title={l.nome}>
              {l.chave === EXTERIOR || l.chave === SEM_REGIAO ? l.nome : l.chave}
            </span>
            <span className="tabular-nums text-muted-foreground text-xs">{formatarPercentual((l.faturamento / total) * 100)}</span>
            <span className="tabular-nums font-medium w-20 text-right">{formatarMoeda(l.faturamento)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CaretDown } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/indicadores";
import type { CoresGrafico } from "@/lib/coresGrafico";
import type { VisaoGeralModel } from "@/model/financeiroModel";
import { ESTADOS_BRASIL, VIEWBOX_BRASIL } from "./mapaBrasil";

const NOMES: Record<string, string> = Object.fromEntries(ESTADOS_BRASIL.map((e) => [e.uf, e.nome]));
const EXTERIOR = "EX";
const SEM_REGIAO = "-";

type Item = VisaoGeralModel["regioes"][number]["itens"][number];
type Linha = { chave: string; nome: string; faturamento: number; vendas: number; itens: Item[] };

const nomeDe = (chave: string) => (chave === SEM_REGIAO ? "Sem região" : chave === EXTERIOR ? "Exterior" : NOMES[chave]);
const dataCurta = (data: string) => new Date(data).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });

// Itens da região agrupados por categoria, da que mais faturou para a que menos.
const porCategoria = (itens: Item[]) => {
  const grupos = new Map<string, { nome: string; faturamento: number; itens: Item[] }>();
  for (const i of itens) {
    const nome = i.categoria ?? "Sem categoria";
    const g = grupos.get(nome) ?? { nome, faturamento: 0, itens: [] };
    g.faturamento += i.faturamento;
    g.itens.push(i);
    grupos.set(nome, g);
  }
  return [...grupos.values()]
    .map((g) => ({ ...g, itens: [...g.itens].sort((a, b) => String(b.data_venda).localeCompare(String(a.data_venda))) }))
    .sort((a, b) => b.faturamento - a.faturamento);
};

// Faturamento por UF de entrega. Venda para fora do Brasil vira um ponto no mar, fora do mapa.
// Clicar (ou tocar) num estado troca a lista pelos itens vendidos nele, agrupados por categoria.
export default function MapaRegioes({ regioes, cores }: { regioes: VisaoGeralModel["regioes"]; cores: CoresGrafico }) {
  const [hover, setHover] = useState<string | null>(null);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [fechadas, setFechadas] = useState<Set<string>>(new Set());
  const foco = hover ?? selecionado;
  // Só o mouse faz hover: no toque o mouseenter "gruda" e o estado continua em foco depois de tocar fora.
  const passar = (chave: string) => ({
    onPointerEnter: (ev: PointerEvent) => ev.pointerType === "mouse" && setHover(chave),
    onPointerLeave: () => setHover(null),
  });
  const alternar = (chave: string) => {
    setSelecionado((atual) => (atual === chave ? null : chave));
    setFechadas(new Set());
  };
  const alternarCategoria = (nome: string) =>
    setFechadas((atual) => {
      const nova = new Set(atual);
      if (!nova.delete(nome)) nova.add(nome);
      return nova;
    });

  // Qualquer sigla que não seja UF (o "EX" do envio, ou outra digitada na venda manual) conta como exterior.
  const linhas = new Map<string, Linha>();
  for (const r of regioes) {
    const chave = r.uf === null ? SEM_REGIAO : NOMES[r.uf] ? r.uf : EXTERIOR;
    const atual = linhas.get(chave) ?? { chave, nome: nomeDe(chave), faturamento: 0, vendas: 0, itens: [] };
    linhas.set(chave, {
      ...atual,
      faturamento: atual.faturamento + r.faturamento,
      vendas: atual.vendas + r.vendas,
      itens: [...atual.itens, ...r.itens],
    });
  }
  const lista = [...linhas.values()].sort((a, b) => (a.chave === SEM_REGIAO ? 1 : b.chave === SEM_REGIAO ? -1 : b.faturamento - a.faturamento));
  const total = lista.reduce((s, l) => s + l.faturamento, 0);
  const maximo = Math.max(1, ...lista.filter((l) => l.chave !== SEM_REGIAO).map((l) => l.faturamento));
  // Raiz quadrada: com SP muito à frente, uma escala linear deixaria os outros estados quase iguais.
  const opacidade = (valor: number) => (valor > 0 ? 0.18 + 0.82 * Math.sqrt(valor / maximo) : 0);
  const exterior = linhas.get(EXTERIOR);
  const focada = foco ? linhas.get(foco) : undefined;
  const aberta = selecionado ? linhas.get(selecionado) : undefined;

  if (!total) return <p className="text-sm text-muted-foreground m-auto">Nenhuma venda paga no período.</p>;

  return (
    // No celular o mapa e a lista se empilham e crescem; do sm para cima ocupam a altura do card.
    <div className="flex flex-col gap-4 sm:absolute sm:inset-0 sm:flex-row">
      <div className="flex flex-col h-64 sm:h-auto sm:flex-1 sm:min-h-0 min-w-0">
        {/* Altura fixa de duas linhas: a legenda fica acima do mapa sem cobri-lo nem fazê-lo pular. */}
        <p className="h-9 shrink-0 text-xs leading-snug" aria-live="polite">
          {foco ? (
            <>
              <span className="font-semibold text-foreground">{nomeDe(foco)}</span>
              <br />
              <span className="text-muted-foreground tabular-nums">
                {focada
                  ? `${formatarMoeda(focada.faturamento)} · ${formatarNumero(focada.vendas)} ${focada.vendas === 1 ? "venda" : "vendas"}`
                  : "Sem vendas"}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Toque num estado</span>
          )}
        </p>
        <svg viewBox={VIEWBOX_BRASIL} className="flex-1 min-h-0 w-full" role="img" aria-label="Mapa do faturamento por estado de entrega">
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
                className="cursor-pointer"
                {...passar(e.uf)}
                onClick={() => alternar(e.uf)}
              />
            );
          })}
          {/* O contorno do estado em foco vem por cima para a borda não ficar escondida pelos vizinhos. */}
          {foco && NOMES[foco] && (
            <path d={ESTADOS_BRASIL.find((e) => e.uf === foco)!.d} fill="none" stroke={cores.frente} strokeWidth={1.4} pointerEvents="none" />
          )}
          {exterior && (
            <g className="cursor-pointer" {...passar(EXTERIOR)} onClick={() => alternar(EXTERIOR)}>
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

      <div className="sm:w-72 shrink-0 max-h-80 sm:max-h-none overflow-y-auto text-sm">
        {selecionado ? (
          <>
            <div className="sticky top-0 bg-card pb-2 mb-1 border-b border-border">
              <button
                onClick={() => setSelecionado(null)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft size={12} /> Todos os estados
              </button>
              <p className="flex items-baseline justify-between gap-2 mt-1">
                <span className="font-semibold">{nomeDe(selecionado)}</span>
                <span className="tabular-nums font-medium">{formatarMoeda(aberta?.faturamento ?? 0)}</span>
              </p>
            </div>
            {!aberta ? (
              <p className="text-muted-foreground text-xs py-2">Sem vendas neste estado.</p>
            ) : (
              porCategoria(aberta.itens).map((g) => (
                <section key={g.nome} className="mb-2">
                  <h3>
                    <button
                      onClick={() => alternarCategoria(g.nome)}
                      aria-expanded={!fechadas.has(g.nome)}
                      className="w-full flex items-center gap-2 rounded-lg bg-muted px-2 py-1.5 text-left font-semibold text-foreground cursor-pointer hover:bg-muted/70"
                    >
                      <CaretDown size={12} className={cn("shrink-0 transition-transform", fechadas.has(g.nome) && "-rotate-90")} />
                      <span className="flex-1 truncate">{g.nome}</span>
                      <span className="text-xs font-normal text-muted-foreground tabular-nums">{g.itens.length}</span>
                      <span className="tabular-nums shrink-0">{formatarMoeda(g.faturamento)}</span>
                    </button>
                  </h3>
                  <ul hidden={fechadas.has(g.nome)} className="mt-1">
                    {g.itens.map((i, n) => (
                      <li key={`${i.id_venda}-${n}`}>
                        <Link to={`/financeiro/vendas/${i.id_venda}`} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted">
                          <span className="flex-1 min-w-0">
                            <span className="block truncate" title={i.titulo}>
                              {i.quantidade > 1 && <span className="text-muted-foreground">{i.quantidade}× </span>}
                              {i.titulo}
                            </span>
                            <span className="block text-xs text-muted-foreground tabular-nums">{dataCurta(i.data_venda)}</span>
                          </span>
                          <span className="tabular-nums shrink-0">{formatarMoeda(i.faturamento)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </>
        ) : (
          <ul className="space-y-0.5">
            {lista.map((l) => (
              <li key={l.chave}>
                <button
                  onClick={() => alternar(l.chave)}
                  {...passar(l.chave)}
                  className={cn("w-full flex items-center gap-2 rounded-lg px-2 py-1 text-left cursor-pointer", foco === l.chave && "bg-muted")}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{
                      background: l.chave === SEM_REGIAO ? cores.anterior : cores.primaria,
                      opacity: l.chave === SEM_REGIAO ? 1 : opacidade(l.faturamento),
                    }}
                  />
                  <span className="flex-1 truncate" title={l.nome}>
                    {l.chave === EXTERIOR || l.chave === SEM_REGIAO ? l.nome : l.chave}
                  </span>
                  <span className="tabular-nums text-muted-foreground text-xs">{formatarPercentual((l.faturamento / total) * 100)}</span>
                  <span className="tabular-nums font-medium w-24 text-right">{formatarMoeda(l.faturamento)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

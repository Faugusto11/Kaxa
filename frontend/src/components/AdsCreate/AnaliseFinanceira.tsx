import { useEffect, useState } from "react";

// Análise de lucro do anúncio, mostrada JUNTO do formulário (não só na revisão): o número que
// interessa depende de três campos que estão aqui — tipo do anúncio, custo do produto e preço de
// venda —, e vê-lo só depois de avançar obrigava a voltar para ajustar o preço.
//
// A tarifa vem do ML (GET /api/anuncios/tarifa), não de um percentual no código: ela varia por
// categoria, muda com o tempo e tem uma parcela fixa por unidade que uma conta de porcentagem
// simples ignora — o que inflava a margem exibida justamente nos itens mais baratos.

export type ItemAnalise = {
  id: number;
  rotulo: string;
  preco: number;
  custo: number | null;
};

type Props = {
  itens: ItemAnalise[];
  tipoAnuncio: "classico" | "premium";
  idCategoria?: number;
  // Versão para a coluna lateral da criação de anúncio: em vez dos blocos lado a lado, linhas
  // empilhadas que cabem na coluna estreita e mostram o desconto do ML sobre o preço.
  compacta?: boolean;
};

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

const ESPERA_DIGITACAO = 600;

type Frete = { frete: number | null; motivo: string | null };

// Sem frete a análise continua, dizendo que ele não entrou na conta.
async function consultarFrete(item: ItemAnalise, tipo: "classico" | "premium"): Promise<Frete> {
  try {
    const params = new URLSearchParams({ preco: String(item.preco), tipo, produto: String(item.id) });
    const res = await fetch(`/api/anuncios/frete?${params}`, { credentials: "include" });
    if (res.ok) return await res.json();
  } catch {
    // Cai no retorno abaixo.
  }
  return { frete: null, motivo: "indisponível" };
}

const AnaliseFinanceira = ({ itens, tipoAnuncio, idCategoria, compacta = false }: Props) => {
  // Preços distintos: a tarifa depende do preço, não do produto. Uma família com cinco variações
  // do mesmo preço custa uma consulta, não cinco.
  const precos = [...new Set(itens.map((i) => i.preco).filter((p) => p > 0))].sort((a, b) => a - b);
  // O frete depende também do produto (peso e medidas da embalagem).
  const comPreco = itens.filter((i) => i.preco > 0);
  const chave = `${tipoAnuncio}|${idCategoria ?? ""}|${comPreco.map((i) => `${i.id}:${i.preco}`).join(",")}`;

  const [tarifas, setTarifas] = useState<Record<number, number>>({});
  const [fretes, setFretes] = useState<Record<string, Frete>>({});
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    // Sem preço não há o que consultar; a tela já mostra o convite a preenchê-lo, e as tarifas
    // antigas ficam onde estão sem aparecer.
    if (precos.length === 0) return;

    let cancelado = false;
    // Espera a digitação parar: sem isso cada tecla no campo de preço vira uma consulta ao ML.
    const timer = setTimeout(async () => {
      setCarregando(true);
      setErro(null);
      try {
        const consultaFretes = Promise.all(
          comPreco.map(async (i): Promise<[string, Frete]> => [`${i.id}:${i.preco}`, await consultarFrete(i, tipoAnuncio)]),
        );
        const respostas = await Promise.all(
          precos.map(async (preco) => {
            const params = new URLSearchParams({ preco: String(preco), tipo: tipoAnuncio });
            if (idCategoria) params.set("categoria", String(idCategoria));
            const res = await fetch(`/api/anuncios/tarifa?${params}`, { credentials: "include" });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Não foi possível consultar a tarifa.");
            return [preco, data.tarifa as number] as const;
          }),
        );
        const fretesConsultados = Object.fromEntries(await consultaFretes);
        if (cancelado) return;
        setFretes(fretesConsultados);
        setTarifas(Object.fromEntries(respostas));
      } catch (err) {
        if (cancelado) return;
        setTarifas({});
        setErro(err instanceof Error ? err.message : "Não foi possível consultar a tarifa.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }, ESPERA_DIGITACAO);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  if (precos.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        Informe o preço de venda para ver o lucro estimado.
      </div>
    );
  }

  if (erro) {
    return (
      <div className="rounded-2xl border border-border bg-muted px-5 py-4 text-sm">
        <p className="font-bold mb-1">Análise financeira indisponível</p>
        <p className="text-muted-foreground">
          {erro} A tarifa vem do Mercado Livre, e sem ela a margem seria um chute. Isso não impede publicar o anúncio.
        </p>
      </div>
    );
  }

  if (carregando || Object.keys(tarifas).length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        Consultando a tarifa do Mercado Livre...
      </div>
    );
  }

  // Sem tarifa consultada não há margem para mostrar. Cair de volta num percentual chutado daria um
  // número com cara de exato que ninguém saberia estar errado — o mesmo vale para o custo ausente.
  const linhas = itens
    .filter((i) => i.preco > 0)
    .map((i) => {
      const tarifa = tarifas[i.preco];
      const frete = fretes[`${i.id}:${i.preco}`] ?? { frete: null, motivo: "calculando..." };
      const margem = i.custo != null && tarifa != null ? i.preco - i.custo - tarifa - (frete.frete ?? 0) : null;
      return {
        ...i,
        tarifa: tarifa ?? null,
        frete: frete.frete,
        motivoFrete: frete.motivo,
        margem,
        margemPct: margem != null && i.preco > 0 ? (margem / i.preco) * 100 : null,
      };
    });

  const unico = linhas.length === 1 ? linhas[0] : null;

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <div className="text-sm font-bold text-foreground">Análise Financeira Estimada</div>
        <div className="text-xs text-muted-foreground mt-0.5">
          Por unidade vendida, no anúncio {tipoAnuncio === "premium" ? "Premium" : "Clássico"}, com tarifa e frete consultados no Mercado Livre
        </div>
      </div>

      {unico ? (
        compacta ? (
          <div className="p-5 flex flex-col divide-y divide-border">
            <div className="flex items-center justify-between py-3 first:pt-1 last:pb-1">
              <span className="text-xs font-medium text-muted-foreground">Preço de venda</span>
              <span className="text-sm font-black text-foreground">{fmt(unico.preco)}</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs font-medium text-muted-foreground">Custo do produto</span>
              {unico.custo != null ? (
                <span className="text-sm font-bold text-muted-foreground">{fmt(unico.custo)}</span>
              ) : (
                <span className="text-xs text-muted-foreground">não informado</span>
              )}
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs font-medium text-muted-foreground">Desconto do ML (tarifa)</span>
              {unico.tarifa != null ? (
                <span className="text-sm font-bold text-destructive">
                  − {fmt(unico.tarifa)} ({(((unico.tarifa) / unico.preco) * 100).toFixed(1)}%)
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">calculando...</span>
              )}
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs font-medium text-muted-foreground">Frete do vendedor</span>
              {unico.frete != null ? (
                <span className="text-sm font-bold text-destructive">− {fmt(unico.frete)}</span>
              ) : (
                <span className="text-xs text-muted-foreground">{unico.motivoFrete} (fora do cálculo)</span>
              )}
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs font-medium text-muted-foreground">Ganho por venda</span>
              {unico.margem != null ? (
                <span className={`text-sm font-black ${unico.margem > 0 ? "text-primary" : "text-destructive"}`}>
                  {fmt(unico.margem)}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">informe o custo unitário</span>
              )}
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs font-medium text-muted-foreground">Margem</span>
              {unico.margemPct != null ? (
                <span className="text-sm font-bold text-foreground">{unico.margemPct.toFixed(1)}%</span>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>
          </div>
        ) : (
          <div className="p-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Preço Venda</div>
              <div className="text-lg font-black text-foreground">{fmt(unico.preco)}</div>
            </div>
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Custo Produto</div>
              <div className="text-lg font-bold text-muted-foreground">
                {unico.custo != null ? fmt(unico.custo) : "não informado"}
              </div>
            </div>
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Tarifa ML</div>
              <div className="text-lg font-bold text-muted-foreground">
                {fmt(unico.tarifa ?? 0)} ({(((unico.tarifa ?? 0) / unico.preco) * 100).toFixed(1)}%)
              </div>
            </div>
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Frete</div>
              <div className="text-lg font-bold text-muted-foreground">
                {unico.frete != null ? fmt(unico.frete) : unico.motivoFrete}
              </div>
            </div>
            <div className="bg-primary/10 rounded-xl p-4 border border-primary/20">
              <div className="text-xs text-primary font-semibold uppercase tracking-wider mb-1">Margem Líquida</div>
              {unico.margem != null && unico.margemPct != null ? (
                <div className={`text-lg font-black ${unico.margem > 0 ? "text-primary" : "text-destructive"}`}>
                  {fmt(unico.margem)} ({unico.margemPct.toFixed(1)}%)
                </div>
              ) : (
                <div className="text-sm font-semibold text-muted-foreground">informe o custo unitário</div>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="p-5 flex flex-col gap-2">
          {linhas.map((l) =>
            compacta ? (
              <div key={l.id} className="rounded-xl border border-border p-3 flex flex-col gap-1.5">
                <p className="text-xs font-semibold text-foreground truncate">{l.rotulo}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>Preço {fmt(l.preco)}</span>
                  <span>Custo {l.custo != null ? fmt(l.custo) : "—"}</span>
                  <span>Tarifa {fmt(l.tarifa ?? 0)}</span>
                  <span>Frete {l.frete != null ? fmt(l.frete) : `${l.motivoFrete} (fora do cálculo)`}</span>
                  {l.margem != null && l.margemPct != null ? (
                    <span className={`font-bold ${l.margem > 0 ? "text-primary" : "text-destructive"}`}>
                      Ganho {fmt(l.margem)} ({l.margemPct.toFixed(1)}%)
                    </span>
                  ) : (
                    <span className="font-semibold">Ganho — informe o custo unitário</span>
                  )}
                </div>
              </div>
            ) : (
              <div key={l.id} className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-border p-3">
                <p className="flex-1 min-w-0 text-sm font-medium text-foreground truncate">{l.rotulo}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Preço {fmt(l.preco)}</span>
                  <span>Custo {l.custo != null ? fmt(l.custo) : "—"}</span>
                  <span>Tarifa {fmt(l.tarifa ?? 0)}</span>
                  <span>Frete {l.frete != null ? fmt(l.frete) : `${l.motivoFrete} (fora do cálculo)`}</span>
                  {l.margem != null && l.margemPct != null ? (
                    <span className={`font-bold ${l.margem > 0 ? "text-primary" : "text-destructive"}`}>
                      Margem {fmt(l.margem)} ({l.margemPct.toFixed(1)}%)
                    </span>
                  ) : (
                    <span className="font-semibold">Margem — informe o custo unitário</span>
                  )}
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
};

export default AnaliseFinanceira;

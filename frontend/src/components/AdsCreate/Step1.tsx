import { type Product } from "../../pages/Ads/AdsCreate";

interface Step1Props {
  products: Product[];
  selected: Product;
}

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

function IconCheck() {
  return (
    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
    </svg>
  );
}

const Step1 = ({ products, selected }: Step1Props) => {
  return (
    <div>
      {/* Info banner */}
      <div className="flex items-start gap-3 bg-primary/10 border border-primary/30 text-primary rounded-xl px-5 py-3.5 mb-5 text-sm">
        <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>
          Produtos com variações (cor, tamanho) devem ser anunciados como{" "}
          <strong>família</strong> — aparecem como único anúncio no ML com seleção de variação pelo comprador.
        </span>
      </div>

      {/* Product list card */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-4">
        <div className="px-5 py-4 border-b border-border">
          <div className="text-base font-bold text-foreground">🔍 Selecionar Produto ou Família</div>
          <div className="text-sm text-muted-foreground mt-0.5">Escolha o item que deseja anunciar</div>
        </div>
        <div className="p-5">

          {/* Search + filter row */}
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                readOnly
                placeholder="Buscar por nome, SKU ou EAN..."
                className="w-full pl-9 pr-4 py-2.5 border border-border rounded-lg bg-muted text-sm placeholder-slate-400 focus:outline-none cursor-default"
              />
            </div>
            <div className="inline-flex bg-muted rounded-lg p-1 flex-shrink-0">
              <button className="px-3 py-1.5 rounded-md text-sm font-semibold bg-card text-foreground shadow-sm">Todos</button>
              <button className="px-3 py-1.5 rounded-md text-sm font-semibold text-muted-foreground">Individuais</button>
              <button className="px-3 py-1.5 rounded-md text-sm font-semibold text-muted-foreground">Famílias</button>
            </div>
          </div>

          {/* Product list */}
          <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto pr-0.5">
            {products.map((p) => {
              const isSel = p.id === selected.id;
              const noStk = p.stock === 0;
              return (
                <div
                  key={p.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all ${
                    isSel
                      ? "border-primary bg-[#f0fdf4] shadow-[0_0_0_3px_rgba(0,166,62,.12)]"
                      : "border-border bg-card"
                  }`}
                >
                  {/* Thumb placeholder */}
                  <div className="w-11 h-11 rounded-lg bg-muted border border-border flex-shrink-0 flex items-center justify-center">
                    <svg className="w-5 h-5 text-border" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" />
                    </svg>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug">{p.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {p.cat} · SKU: {p.sku}
                          {p.ean !== "—" ? ` · EAN: ${p.ean}` : ""}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-bold text-foreground">{fmt(p.cost)}</p>
                        <p className={`text-xs ${noStk ? "text-red-500 font-semibold" : "text-muted-foreground"}`}>
                          {noStk ? "Sem estoque" : `${p.stock} un.`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-2 text-xs font-bold">
                      {p.type === "family" && (
                        <span className="px-2 py-0.5 bg-purple-50 text-purple-600 rounded-full border border-purple-100">Família</span>
                      )}
                      {p.mlId && (
                        <span className="px-2 py-0.5 bg-primary/10 text-primary rounded-full border border-primary/20">ML: {p.mlId}</span>
                      )}
                      {noStk && (
                        <span className="px-2 py-0.5 bg-red-50 text-red-500 rounded-full border border-red-100">Sem estoque</span>
                      )}
                      {p.famId && p.type !== "family" && (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-600 rounded-full border border-amber-100">Tem família</span>
                      )}
                    </div>

                    {p.vars && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {p.vars.map((v) => (
                          <span key={v} className="px-2 py-0.5 bg-muted border border-border rounded text-xs text-muted-foreground">{v}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Radio circle */}
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 flex-shrink-0 ${isSel ? "border-primary bg-primary" : "border-border"}`}>
                    {isSel && <IconCheck />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Family alert */}
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 mb-4">
        <svg className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <div className="flex-1">
          <div className="text-sm font-bold text-amber-800 mb-0.5">Este produto pertence a uma família</div>
          <div className="text-xs text-amber-700 leading-relaxed mb-3">
            Este produto pertence a "Família Sapato Beira Rio (35-40)". Anunciar a família agrupa as variações em um único anúncio no ML, melhorando a experiência do comprador e o posicionamento.
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600 transition-all">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Anunciar família completa
            </button>
            <button className="px-3.5 py-1.5 bg-card border border-amber-300 text-amber-700 rounded-lg text-xs font-semibold hover:bg-amber-50 transition-all">
              Anunciar só este produto
            </button>
          </div>
        </div>
      </div>

      {/* Next button */}
      <div className="flex justify-end">
        <button className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-[0_4px_14px_rgba(0,166,62,.25)] hover:bg-primary/90 transition-all">
          Configurar Anúncio
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14m-7-7l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Step1;
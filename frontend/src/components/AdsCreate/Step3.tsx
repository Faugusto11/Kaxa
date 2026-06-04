import { type Product } from "../../pages/Ads/AdsCreate";

interface MockAd {
  title: string;
  desc: string;
  price: string;
  qty: string;
  adType: "classic" | "premium";
}

interface Step3Props {
  selected: Product;
  ad: MockAd;
}

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

const Step3 = ({ selected, ad }: Step3Props) => {
  const priceNum = parseFloat(ad.price.replace(",", "."));
  const qtyNum = parseInt(ad.qty);
  const feeRate = ad.adType === "premium" ? 0.16 : 0.11;
  const fee = priceNum * feeRate;
  const margin = priceNum - selected.cost - fee;
  const marginPct = ((margin / priceNum) * 100).toFixed(1);

  return (
    <div>
      {/* Confirmation banner */}
      <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-5 py-3.5 mb-5 text-sm">
        <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>
          Ao confirmar, o anúncio será <strong>criado na sua conta do ML via API</strong>. Verifique todos os dados antes de publicar.
        </span>
      </div>

      {/* Preview card */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-5">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-foreground">👁️ Prévia do Anúncio</div>
            <div className="text-xs text-muted-foreground mt-0.5">Como aparecerá no Mercado Livre</div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${ad.adType === "premium" ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground"}`}>
            {ad.adType === "premium" ? "⭐ Premium" : "Clássico"}
          </span>
        </div>
        <div className="p-6">
          <div className="flex flex-col sm:flex-row gap-5 items-start">
            {/* Image placeholder */}
            <div className="w-full sm:w-36 h-36 rounded-xl bg-muted border border-border flex-shrink-0 flex items-center justify-center">
              <svg className="w-10 h-10 text-border" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-foreground leading-snug mb-2">{ad.title}</h3>
              <div className="text-2xl font-black text-foreground mb-3">R$ {ad.price}</div>
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-muted border border-border rounded-lg text-xs text-muted-foreground">
                  <svg className="w-3 h-3 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Frete grátis (simulado)
                </span>
                <span className="px-2.5 py-1 bg-muted border border-border rounded-lg text-xs text-muted-foreground">
                  {qtyNum} un. disponíveis
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{ad.desc}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Financial analysis */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-5">
        <div className="px-5 py-4 border-b border-border">
          <div className="text-sm font-bold text-foreground">💰 Análise Financeira Estimada</div>
          <div className="text-xs text-muted-foreground mt-0.5">Por unidade vendida, após comissão do ML</div>
        </div>
        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-muted rounded-xl p-4 border border-border">
            <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Preço Venda</div>
            <div className="text-lg font-black text-foreground">R$ {ad.price}</div>
          </div>
          <div className="bg-muted rounded-xl p-4 border border-border">
            <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Custo Produto</div>
            <div className="text-lg font-bold text-muted-foreground">{fmt(selected.cost)}</div>
          </div>
          <div className="bg-muted rounded-xl p-4 border border-border">
            <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Tarifa ML</div>
            <div className="text-lg font-bold text-muted-foreground">{fmt(fee)} ({(feeRate * 100).toFixed(0)}%)</div>
          </div>
          <div className="bg-primary/10 rounded-xl p-4 border border-green-100">
            <div className="text-xs text-primary font-semibold uppercase tracking-wider mb-1">Margem Líquida</div>
            <div className={`text-lg font-black ${margin > 0 ? "text-primary" : "text-red-500"}`}>
              {fmt(margin)} ({marginPct}%)
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-card text-muted-foreground border border-border rounded-xl text-sm font-semibold hover:border-foreground/40 transition-all">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 12H5m7 7l-7-7 7-7" />
          </svg>
          Voltar e Editar
        </button>
        <button className="inline-flex items-center gap-2 px-7 py-3 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-[0_4px_16px_rgba(0,166,62,.3)] hover:shadow-[0_6px_20px_rgba(0,166,62,.4)]">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          Publicar no Mercado Livre
        </button>
      </div>
    </div>
  );
};

export default Step3;
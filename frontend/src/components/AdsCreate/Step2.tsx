import { type Product } from "../../pages/Ads/AdsCreate";

interface MockAd {
  title: string;
  desc: string;
  price: string;
  qty: string;
  adType: "classic" | "premium";
}

interface Step2Props {
  selected: Product;
  ad: MockAd;
}

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

const Step2 = ({ selected, ad }: Step2Props) => {
  const priceNum = parseFloat(ad.price.replace(",", "."));
  const feeRate = ad.adType === "premium" ? 0.16 : 0.11;
  const margin = priceNum - selected.cost - priceNum * feeRate;
  const marginPct = ((margin / priceNum) * 100).toFixed(1);

  return (
    <div>
      {/* Selected product bar */}
      <div className="flex items-center gap-3 bg-card border border-border shadow-sm rounded-xl px-4 py-3 mb-5">
        <div className="w-10 h-10 rounded-lg bg-muted border border-border flex-shrink-0 flex items-center justify-center">
          <svg className="w-5 h-5 text-border" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-foreground truncate">{selected.name}</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {selected.type === "family" ? "Família" : "Individual"} · {selected.cat} · {selected.stock} un. em estoque
          </div>
        </div>
        <button className="text-xs font-semibold text-primary hover:underline flex-shrink-0">Trocar</button>
      </div>

      {/* Form card */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-5">
        <div className="px-5 py-4 border-b border-border">
          <div className="text-sm font-bold text-foreground">📝 Dados do Anúncio</div>
          <div className="text-xs text-muted-foreground mt-0.5">Preencha as informações que aparecerão no Mercado Livre</div>
        </div>
        <div className="p-6 flex flex-col gap-5">

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-1.5">
              Título do Anúncio <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              readOnly
              value={ad.title}
              className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none cursor-default"
            />
            <div className="flex justify-between mt-1">
              <p className="text-xs text-muted-foreground">Máximo 60 caracteres — seja específico para melhorar o posicionamento.</p>
              <span className="text-xs text-muted-foreground flex-shrink-0">{ad.title.length}/60</span>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-1.5">Descrição Detalhada</label>
            <textarea
              readOnly
              value={ad.desc}
              rows={4}
              className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none resize-none cursor-default"
            />
            <p className="text-xs text-muted-foreground mt-1">Uma boa descrição aumenta a taxa de conversão do anúncio.</p>
          </div>

          {/* Price + Qty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5">
                Valor de Venda (R$) <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">R$</span>
                <input
                  type="text"
                  readOnly
                  value={ad.price}
                  className="w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none cursor-default"
                />
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Custo: <span className="font-semibold text-muted-foreground">{fmt(selected.cost)}</span> · Margem:{" "}
                <span className={`font-semibold ${margin > 0 ? "text-primary" : "text-red-500"}`}>
                  {fmt(margin)} ({marginPct}%)
                </span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5">
                Quantidade a Anunciar <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                readOnly
                value={ad.qty}
                className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none cursor-default"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Estoque disponível: <span className="font-semibold text-muted-foreground">{selected.stock}</span> un.
              </p>
            </div>
          </div>

          {/* Ad type */}
          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-2">
              Tipo de Anúncio <span className="text-red-400">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["classic", "premium"] as const).map((t) => {
                const isChecked = ad.adType === t;
                return (
                  <label
                    key={t}
                    className={`flex gap-3 p-4 border-2 rounded-xl cursor-default ${
                      isChecked ? "border-primary bg-primary/10" : "border-border"
                    }`}
                  >
                    <input
                      type="radio"
                      readOnly
                      checked={isChecked}
                      className="mt-0.5 flex-shrink-0 accent-primary"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground">
                          {t === "classic" ? "Clássico" : "Premium"}
                        </span>
                        {t === "premium" && (
                          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-xs font-bold rounded">Recomendado</span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                        Comissão de <strong className="text-foreground/80">{t === "classic" ? "11%" : "16%"}</strong> sobre a venda.{" "}
                        {t === "classic" ? "Posicionamento padrão, ideal para iniciar." : "Melhor posicionamento e visibilidade."}
                      </div>
                    </div>
                  </label>
                );
              })}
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
          Voltar
        </button>
        <button className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-[0_4px_14px_rgba(0,166,62,.25)]">
          Revisar Anúncio
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14m-7-7l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Step2;
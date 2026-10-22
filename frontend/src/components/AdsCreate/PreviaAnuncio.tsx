import { Package } from "@phosphor-icons/react";

// Prévia ao vivo do anúncio, no estilo do card de publicação do Mercado Livre: capa e título no
// topo, preço em destaque e os selos do anúncio abaixo. Vai fixa na lateral (sticky) enquanto o
// formulário da etapa "Dados do Anúncio" é preenchido — responder ao campo é o que a deixa útil,
// então nada aqui é um "salvar para ver".
type Props = {
  imagens: string[];
  titulo: string;
  descricao: string;
  tipoAnuncio: "classico" | "premium";
  precoMin: number;
  precoMax: number;
  quantidadeTotal: number;
  ehFamilia: boolean;
  quantidadeItens: number; // nº de variações no caso de família
};

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

const PreviaAnuncio = ({
  imagens,
  titulo,
  descricao,
  tipoAnuncio,
  precoMin,
  precoMax,
  quantidadeTotal,
  ehFamilia,
  quantidadeItens,
}: Props) => {
  const temPreco = precoMax > 0;

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-6 mb-5">
      <div className="px-5 py-4 border-b border-border">
        <div className="text-sm font-bold text-foreground">Prévia do anúncio</div>
        <div className="text-xs text-muted-foreground mt-0.5">Como vai aparecer no Mercado Livre</div>
      </div>

      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className="w-24 h-24 rounded-xl bg-muted border border-border flex-shrink-0 overflow-hidden">
            {imagens[0] ? (
              <img src={imagens[0]} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Package className="w-9 h-9 text-border" strokeWidth={1.5} />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground leading-snug">{titulo.trim() || "Nome do anúncio"}</p>
            <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
              O Mercado Livre acrescenta cor e tamanho ao final deste nome para montar o título.
            </p>
          </div>
        </div>

        <div className="mt-4">
          {temPreco ? (
            <p className="text-2xl font-black text-foreground">
              {precoMin === precoMax ? fmt(precoMin) : `${fmt(precoMin)} – ${fmt(precoMax)}`}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Informe o valor de venda para ver o preço.</p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              tipoAnuncio === "premium"
                ? "bg-warning text-warning-foreground"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {tipoAnuncio === "premium" ? "Premium" : "Clássico"}
          </span>
          {quantidadeTotal > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-muted border border-border text-xs text-muted-foreground">
              {quantidadeTotal} un. disponíveis
            </span>
          )}
          {ehFamilia && quantidadeItens > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-muted border border-border text-xs text-muted-foreground">
              {quantidadeItens} {quantidadeItens === 1 ? "anúncio" : "anúncios"} (um por variação)
            </span>
          )}
        </div>

        {descricao.trim() && (
          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3 mt-3 border-t border-border pt-3">
            {descricao}
          </p>
        )}
      </div>
    </div>
  );
};

export default PreviaAnuncio;

import { useState } from "react";
import toast from "react-hot-toast";
import { ArrowClockwise, Package, Rocket } from "@phosphor-icons/react";

import { useAnuncioContext } from "@/Context/AdsContext";

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

const TAXA_ML: Record<"classico" | "premium", number> = { classico: 0.11, premium: 0.16 };

const Step3 = () => {
  const { selecaoCriacao, dadosCriacao, setCurrentStep, criarAnuncio, modoHomologacao } = useAnuncioContext();
  const [publicando, setPublicando] = useState(false);

  if (!selecaoCriacao || !dadosCriacao) {
    return <p className="text-sm text-muted-foreground">Nenhum anúncio configurado. Volte e preencha os dados.</p>;
  }

  const precos = dadosCriacao.tipo_origem_anuncio === "produto"
    ? [dadosCriacao.valor_venda_anuncio_item]
    : dadosCriacao.itens.map((i) => i.valor_venda_anuncio_item);
  const precoMin = Math.min(...precos);
  const precoMax = Math.max(...precos);
  const quantidadeTotal = dadosCriacao.tipo_origem_anuncio === "produto"
    ? dadosCriacao.quantidade_anuncio_item
    : dadosCriacao.itens.reduce((acc, i) => acc + i.quantidade_anuncio_item, 0);

  const custo = selecaoCriacao.tipo === "produto" ? selecaoCriacao.produto.custo_produto : undefined;
  const taxaRate = TAXA_ML[dadosCriacao.tipo_anuncio];
  const fee = precoMin * taxaRate;
  const margem = custo !== undefined ? precoMin - custo - fee : undefined;
  const margemPct = margem !== undefined && precoMin > 0 ? ((margem / precoMin) * 100).toFixed(1) : undefined;

  async function publicar() {
    setPublicando(true);
    const toastId = toast.loading(modoHomologacao ? "Validando no Mercado Livre..." : "Publicando no Mercado Livre...");
    try {
      const resultado = await criarAnuncio(dadosCriacao!);

      // Em homologação nada foi publicado: não avança para a etapa "Concluído", que fala de um
      // anúncio no ar e oferece o link do anúncio que não existe.
      if ("homologacao" in resultado) {
        toast.success(resultado.mensagem, { id: toastId, duration: 8000 });
        return;
      }

      toast.success("Anúncio publicado com sucesso!", { id: toastId });
      setCurrentStep(4);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao publicar anúncio.", { id: toastId });
    } finally {
      setPublicando(false);
    }
  }

  return (
    <div>
      {modoHomologacao && (
        <div className="mb-5 rounded-2xl border border-warning bg-warning/10 px-5 py-4 text-sm text-foreground">
          <p className="font-bold mb-1">Modo homologação ativo</p>
          <p className="text-muted-foreground">
            Este ambiente não publica. O anúncio é enviado ao Mercado Livre apenas para validação — ele responde se
            passaria ou lista os erros, e nada é criado no ML nem no sistema. As imagens, essas já foram enviadas para
            a sua conta no momento do upload.
          </p>
        </div>
      )}

      {/* Preview card */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-5">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-foreground">Prévia do Anúncio</div>
            <div className="text-xs text-muted-foreground mt-0.5">Como aparecerá no Mercado Livre</div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${dadosCriacao.tipo_anuncio === "premium" ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground"}`}>
            {dadosCriacao.tipo_anuncio === "premium" ? "Premium" : "Clássico"}
          </span>
        </div>
        <div className="p-6">
          <div className="flex flex-col sm:flex-row gap-5 items-start">
            <div className="w-full sm:w-36 h-36 rounded-xl bg-muted border border-border flex-shrink-0 overflow-hidden">
              {dadosCriacao.imagens[0] ? (
                <img src={dadosCriacao.imagens[0].url_imagem} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full flex items-center justify-center">
                  <Package className="w-10 h-10 text-border" strokeWidth={1.5} />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-foreground leading-snug mb-2">{dadosCriacao.titulo_anuncio}</h3>
              <div className="text-2xl font-black text-foreground mb-3">
                {precoMin === precoMax ? fmt(precoMin) : `${fmt(precoMin)} – ${fmt(precoMax)}`}
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="px-2.5 py-1 bg-muted border border-border rounded-lg text-xs text-muted-foreground">
                  {quantidadeTotal} un. disponíveis
                </span>
                {dadosCriacao.tipo_origem_anuncio === "familia" && (
                  <span className="px-2.5 py-1 bg-muted border border-border rounded-lg text-xs text-muted-foreground">
                    {dadosCriacao.itens.length} variações
                  </span>
                )}
              </div>
              {dadosCriacao.descricao_anuncio && (
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{dadosCriacao.descricao_anuncio}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Financial analysis (só para produto único, onde temos custo unitário) */}
      {margem !== undefined && margemPct !== undefined && (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden mb-5">
          <div className="px-5 py-4 border-b border-border">
            <div className="text-sm font-bold text-foreground">Análise Financeira Estimada</div>
            <div className="text-xs text-muted-foreground mt-0.5">Por unidade vendida, após comissão do ML</div>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Preço Venda</div>
              <div className="text-lg font-black text-foreground">{fmt(precoMin)}</div>
            </div>
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Custo Produto</div>
              <div className="text-lg font-bold text-muted-foreground">{fmt(custo ?? 0)}</div>
            </div>
            <div className="bg-muted rounded-xl p-4 border border-border">
              <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Tarifa ML</div>
              <div className="text-lg font-bold text-muted-foreground">{fmt(fee)} ({(taxaRate * 100).toFixed(0)}%)</div>
            </div>
            <div className="bg-primary/10 rounded-xl p-4 border border-primary/20">
              <div className="text-xs text-primary font-semibold uppercase tracking-wider mb-1">Margem Líquida</div>
              <div className={`text-lg font-black ${margem > 0 ? "text-primary" : "text-destructive"}`}>
                {fmt(margem)} ({margemPct}%)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          disabled={publicando}
          onClick={() => setCurrentStep(2)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-card text-muted-foreground border border-border rounded-xl text-sm font-semibold hover:border-foreground/40 transition-all disabled:opacity-50"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 12H5m7 7l-7-7 7-7" />
          </svg>
          Voltar e Editar
        </button>
        <button
          disabled={publicando}
          onClick={publicar}
          className="inline-flex items-center gap-2 px-7 py-3 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-[0_4px_16px_rgba(0,166,62,.3)] hover:shadow-[0_6px_20px_rgba(0,166,62,.4)] disabled:opacity-60"
        >
          {publicando ? <ArrowClockwise className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
          {publicando
            ? modoHomologacao ? "Validando..." : "Publicando..."
            : modoHomologacao ? "Validar no Mercado Livre" : "Publicar no Mercado Livre"}
        </button>
      </div>
    </div>
  );
};

export default Step3;

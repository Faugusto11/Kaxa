import { useNavigate } from "react-router-dom";
import { useAnuncioContext } from "@/Context/AdsContext";

const Step4 = () => {
  const { anuncioCriado, resetCriacao } = useAnuncioContext();
  const navigate = useNavigate();

  if (!anuncioCriado) {
    return <p className="text-sm text-muted-foreground">Nenhum anúncio publicado ainda.</p>;
  }

  function criarNovo() {
    resetCriacao();
  }

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      <div className="text-center px-8 py-16">

        {/* Success icon */}
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-5">
          <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>

        <div className="text-2xl font-bold text-foreground mb-2">Anúncio publicado com sucesso!</div>
        <p className="text-md text-muted-foreground max-w-md mx-auto mb-4 leading-relaxed">
          "{anuncioCriado.titulo_anuncio}" foi criado com sucesso na sua conta do Mercado Livre.
        </p>

        {/* ML ID badge */}
        <div className="inline-flex items-center gap-2 bg-muted border border-border rounded-lg px-4 py-2 mb-8">
          <span className="text-sm text-muted-foreground font-medium">ID do anúncio:</span>
          <span className="font-mono text-sm font-bold text-foreground/80">{anuncioCriado.codigo_anuncio}</span>
        </div>

        {/* Actions */}
        <div className="flex gap-3 justify-center flex-wrap">
          <button
            onClick={criarNovo}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Criar Novo Anúncio
          </button>
          {anuncioCriado.permalink_anuncio && (
            <a
              href={anuncioCriado.permalink_anuncio}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-card border border-border text-foreground/80 rounded-xl text-sm font-semibold hover:border-foreground/40 transition-all"
            >
              Ver no Mercado Livre
            </a>
          )}
          <button
            onClick={() => { resetCriacao(); navigate("/anuncios"); }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-card border border-border text-foreground/80 rounded-xl text-sm font-semibold hover:border-foreground/40 transition-all"
          >
            Ver Todos os Anúncios
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14m-7-7l7 7-7 7" />
            </svg>
          </button>
        </div>

      </div>
    </div>
  );
};

export default Step4;

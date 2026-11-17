import { ArrowClockwise, CaretLeft, CaretRight, ImageSquare, Star, Trash, UploadSimple } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { CLASSE_ROTULO } from "@/components/ui/form-styles";
import type { ImagemAnuncioModel } from "@/model/anuncioModel";

type Props = {
  imagens: ImagemAnuncioModel[];
  // Sufixo do rótulo quando o cartão tem abas por tamanho ("Imagens — 38").
  rotulo?: string;
  enviando: boolean;
  onAdicionar: () => void;
  onRemover: (indice: number) => void;
  onMover: (indice: number, direcao: -1 | 1) => void;
  onDefinirCapa: (indice: number) => void;
};

// Fotos de uma variação. No Mercado Livre cada variação é dona da própria galeria; a primeira é a capa.
const GaleriaVariacao = ({ imagens, rotulo, enviando, onAdicionar, onRemover, onMover, onDefinirCapa }: Props) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className={CLASSE_ROTULO}>Imagens{rotulo ? ` — ${rotulo}` : ""}</span>
      <Button type="button" variant="outline" size="xs" disabled={enviando} onClick={onAdicionar} className="gap-1">
        {enviando ? <ArrowClockwise className="animate-spin" /> : <UploadSimple />}
        Adicionar
      </Button>
    </div>

    {imagens.length === 0 ? (
      <div className="flex items-center justify-center gap-2 text-muted-foreground py-4 border-[1.5px] border-dashed border-border rounded-xl text-xs">
        <ImageSquare size={16} /> Adicione ao menos uma imagem.
      </div>
    ) : (
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {imagens.map((img, i) => (
          <div
            key={img.id_imagem}
            className={`group relative aspect-square rounded-lg overflow-hidden border-[1.5px] ${i === 0 ? "border-primary" : "border-border"}`}
          >
            <img src={img.url_imagem} alt={`Imagem ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />

            {i === 0 && (
              <span className="absolute top-0.5 left-0.5 flex items-center rounded bg-primary px-1 py-0.5 text-primary-foreground" title="Capa">
                <Star size={9} weight="fill" />
              </span>
            )}

            <div className="absolute inset-0 flex flex-col justify-between p-0.5 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-within:opacity-100 transition-opacity bg-black/30">
              <div className="flex justify-end">
                <button type="button" onClick={() => onRemover(i)} title="Remover" className="p-1 rounded bg-card/90 text-destructive hover:bg-card">
                  <Trash size={11} />
                </button>
              </div>
              <div className="flex items-center justify-between gap-0.5">
                <button
                  type="button"
                  onClick={() => onMover(i, -1)}
                  disabled={i === 0}
                  title="Mover para trás"
                  className="p-1 rounded bg-card/90 text-foreground hover:bg-card disabled:opacity-30"
                >
                  <CaretLeft size={11} />
                </button>
                {i !== 0 && (
                  <button type="button" onClick={() => onDefinirCapa(i)} title="Definir como capa" className="p-1 rounded bg-card/90 text-primary hover:bg-card">
                    <Star size={11} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onMover(i, 1)}
                  disabled={i === imagens.length - 1}
                  title="Mover para frente"
                  className="p-1 rounded bg-card/90 text-foreground hover:bg-card disabled:opacity-30"
                >
                  <CaretRight size={11} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export default GaleriaVariacao;

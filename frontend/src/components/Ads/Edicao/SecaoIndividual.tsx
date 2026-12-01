import { WarningCircle } from "@phosphor-icons/react";
import { Label } from "@/components/ui/label";
import { CLASSE_CAMPO_FICHA, CLASSE_ROTULO } from "@/components/ui/form-styles";
import { cn } from "@/lib/utils";
import type { AnuncioItemDetalhe } from "@/model/anuncioModel";
import GaleriaVariacao from "./GaleriaVariacao";
import { CampoNumero } from "@/components/ui/campo-numero";

type CampoItem = "valor_venda_anuncio_item" | "quantidade_anuncio_item";

type Props = {
  item: AnuncioItemDetalhe;
  onAtualizarItem: (idItem: number, campo: CampoItem, valor: number) => void;
  enviandoImagem: boolean;
  onAdicionarImagem: () => void;
  onRemoverImagem: (indice: number) => void;
  onMoverImagem: (indice: number, direcao: -1 | 1) => void;
  onDefinirCapa: (indice: number) => void;
};

// Anúncio de um item só: preço, estoque e imagens direto na seção, sem cartão de variação. O status
// fica em Informações gerais, porque o do anúncio é o do item; o link do ML, no cabeçalho da página.
const SecaoIndividual = ({ item, onAtualizarItem, enviandoImagem, onAdicionarImagem, onRemoverImagem, onMoverImagem, onDefinirCapa }: Props) => {
  const semEstoque = Number(item.quantidade_anuncio_item) === 0;
  const encerrado = item.status_anuncio_item === "encerrado";

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-bold text-foreground">Anúncio</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="preco-anuncio" className={CLASSE_ROTULO}>
            Preço
          </Label>
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">R$</span>
            <CampoNumero
              id="preco-anuncio"
              disabled={encerrado}
              casas={2}
              valor={item.valor_venda_anuncio_item}
              onValor={(v) => onAtualizarItem(item.id_anuncio_item, "valor_venda_anuncio_item", v)}
              className={`${CLASSE_CAMPO_FICHA} pl-8 text-right`}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="estoque-anuncio" className={CLASSE_ROTULO}>
            Estoque
          </Label>
          <CampoNumero
            id="estoque-anuncio"
            disabled={encerrado}
            valor={item.quantidade_anuncio_item}
            onValor={(v) => onAtualizarItem(item.id_anuncio_item, "quantidade_anuncio_item", v)}
            className={`${CLASSE_CAMPO_FICHA} text-right ${semEstoque && !encerrado ? "border-warning-foreground/40" : ""}`}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="codigo-anuncio" className={CLASSE_ROTULO}>
            Código
          </Label>
          <input
            id="codigo-anuncio"
            readOnly
            value={item.codigo_anuncio_item}
            className={cn(CLASSE_CAMPO_FICHA, "font-mono text-muted-foreground bg-muted focus:bg-muted")}
          />
        </div>
      </div>

      {semEstoque && !encerrado && (
        <div className="flex items-center gap-2 rounded-xl px-3 py-2 bg-warning border border-warning-foreground/25 text-warning-foreground text-xs">
          <WarningCircle size={14} weight="fill" className="flex-shrink-0" />
          {item.status_anuncio_item === "ativo" ? "Sem estoque: o Mercado Livre pausa o anúncio." : "Sem estoque."}
        </div>
      )}

      {!encerrado && (
        <GaleriaVariacao
          imagens={item.imagens}
          enviando={enviandoImagem}
          onAdicionar={onAdicionarImagem}
          onRemover={onRemoverImagem}
          onMover={onMoverImagem}
          onDefinirCapa={onDefinirCapa}
        />
      )}
    </section>
  );
};

export default SecaoIndividual;

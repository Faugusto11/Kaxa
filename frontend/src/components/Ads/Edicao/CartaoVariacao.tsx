import { ArrowSquareOut, Megaphone, WarningCircle } from "@phosphor-icons/react";
import { Label } from "@/components/ui/label";
import { CLASSE_CAMPO_COMPACTO, CLASSE_ROTULO, SEM_SPINNER } from "@/components/ui/form-styles";
import type { AnuncioItemDetalhe } from "@/model/anuncioModel";
import GaleriaVariacao from "./GaleriaVariacao";
import {
  STATUS_DOT_CLASSE,
  STATUS_ITEM_CLASSE,
  STATUS_ITEM_OPCOES,
  badgesAtributos,
  labelTamanho,
  rotuloStatus,
  valorCor,
} from "./variacoes";

type CampoItem = "valor_venda_anuncio_item" | "quantidade_anuncio_item";

type Props = {
  // Itens do mesmo grupo (mesma cor e gênero); mais de um vira abas por tamanho.
  grupoItens: AnuncioItemDetalhe[];
  idAtivo: number;
  onTrocarAba: (idItem: number) => void;
  ehFamilia: boolean;
  onAtualizarItem: (idItem: number, campo: CampoItem, valor: number) => void;
  onAtualizarStatus: (idItem: number, status: "ativo" | "pausado") => void;
  // Variação cuja imagem está subindo agora (o botão dela gira).
  idItemEnviandoImagem: number | null;
  onAdicionarImagem: (idItem: number) => void;
  onRemoverImagem: (idItem: number, indice: number) => void;
  onMoverImagem: (idItem: number, indice: number, direcao: -1 | 1) => void;
  onDefinirCapa: (idItem: number, indice: number) => void;
};

const etiqueta = "inline-flex items-center rounded-md bg-card border border-border px-1.5 py-0.5 text-[11px] font-medium text-foreground";

const CartaoVariacao = ({
  grupoItens,
  idAtivo,
  onTrocarAba,
  ehFamilia,
  onAtualizarItem,
  onAtualizarStatus,
  idItemEnviandoImagem,
  onAdicionarImagem,
  onRemoverImagem,
  onMoverImagem,
  onDefinirCapa,
}: Props) => {
  const item = grupoItens.find((i) => i.id_anuncio_item === idAtivo) ?? grupoItens[0];
  const corLabel = valorCor(grupoItens[0].atributos_anuncio_item);
  const generoLabel = grupoItens[0].atributos_anuncio_item?.GENDER;
  const temAbas = grupoItens.length > 1;
  const badges = badgesAtributos(item.atributos_anuncio_item);
  const semEstoque = Number(item.quantidade_anuncio_item) === 0;
  const encerrado = item.status_anuncio_item === "encerrado";
  const temCabecalho = !!(corLabel || generoLabel || temAbas);

  return (
    <div className="rounded-xl border-[1.5px] border-border overflow-hidden">
      {temCabecalho && (
        <div className="bg-muted/50 border-b border-border px-4 py-2.5 space-y-2">
          {(corLabel || generoLabel) && (
            <div className="flex flex-wrap gap-1">
              {corLabel && (
                <span className={etiqueta}>
                  <span className="text-muted-foreground mr-1">Cor:</span>
                  {corLabel}
                </span>
              )}
              {generoLabel && (
                <span className={etiqueta}>
                  <span className="text-muted-foreground mr-1">Gênero:</span>
                  {generoLabel}
                </span>
              )}
            </div>
          )}

          {temAbas && (
            <div className="flex flex-wrap gap-1">
              {grupoItens.map((it, i) => (
                <button
                  key={it.id_anuncio_item}
                  type="button"
                  onClick={() => onTrocarAba(it.id_anuncio_item)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    it.id_anuncio_item === item.id_anuncio_item
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border hover:text-foreground"
                  }`}
                  title={`Status: ${rotuloStatus(it.status_anuncio_item)}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      it.id_anuncio_item === item.id_anuncio_item && it.status_anuncio_item === "ativo"
                        ? "bg-primary-foreground"
                        : STATUS_DOT_CLASSE[it.status_anuncio_item]
                    }`}
                  />
                  {labelTamanho(it, i)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={`p-4 space-y-4 transition-colors ${encerrado ? "bg-muted/40 opacity-70" : ""}`}>
        <div className="flex items-start gap-3">
          <div className="h-14 w-14 rounded-lg bg-muted border border-border flex-shrink-0 overflow-hidden">
            {item.imagens[0] ? (
              <img src={item.imagens[0].url_imagem} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Megaphone className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            {!temAbas && !corLabel && badges.length > 0 ? (
              <div className="flex flex-wrap gap-1 mb-1">
                {badges.map((b) => (
                  <span key={b.chave} className={etiqueta}>
                    <span className="text-muted-foreground mr-1">{b.label}:</span>
                    {b.valor}
                  </span>
                ))}
              </div>
            ) : !temAbas && !corLabel ? (
              <p className="text-sm font-semibold text-foreground truncate" title={item.nome_anuncio_item ?? ""}>
                {item.nome_anuncio_item || "Item único"}
              </p>
            ) : null}
            {item.permalink_anuncio_item ? (
              <a
                href={item.permalink_anuncio_item}
                target="_blank"
                rel="noopener noreferrer"
                title="Ver anúncio no Mercado Livre"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground font-mono truncate hover:text-primary hover:underline"
              >
                {item.codigo_anuncio_item}
                <ArrowSquareOut size={11} className="flex-shrink-0" />
              </a>
            ) : (
              <p className="text-xs text-muted-foreground font-mono truncate">{item.codigo_anuncio_item}</p>
            )}
          </div>

          {ehFamilia && (
            <div className="flex-shrink-0">
              {encerrado ? (
                <span className={`inline-flex items-center px-2 py-1 rounded-md text-[11px] font-semibold ${STATUS_ITEM_CLASSE.encerrado}`}>
                  Encerrado
                </span>
              ) : (
                <div className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
                  {STATUS_ITEM_OPCOES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={opt.value === "ativo" && semEstoque}
                      title={opt.value === "ativo" && semEstoque ? "Informe o estoque para ativar." : undefined}
                      onClick={() => onAtualizarStatus(item.id_anuncio_item, opt.value)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                        item.status_anuncio_item === opt.value
                          ? STATUS_ITEM_CLASSE[opt.value]
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`preco-${item.id_anuncio_item}`} className={CLASSE_ROTULO}>
              Preço (R$)
            </Label>
            <input
              id={`preco-${item.id_anuncio_item}`}
              type="number"
              min={0}
              step="0.01"
              disabled={encerrado}
              value={item.valor_venda_anuncio_item}
              onChange={(e) => onAtualizarItem(item.id_anuncio_item, "valor_venda_anuncio_item", Number(e.target.value))}
              className={`${CLASSE_CAMPO_COMPACTO} ${SEM_SPINNER} text-right`}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`estoque-${item.id_anuncio_item}`} className={CLASSE_ROTULO}>
              Estoque
            </Label>
            <input
              id={`estoque-${item.id_anuncio_item}`}
              type="number"
              min={0}
              step="1"
              disabled={encerrado}
              value={item.quantidade_anuncio_item}
              onChange={(e) => onAtualizarItem(item.id_anuncio_item, "quantidade_anuncio_item", Number(e.target.value))}
              className={`${CLASSE_CAMPO_COMPACTO} ${SEM_SPINNER} text-right ${semEstoque && !encerrado ? "border-warning-foreground/40" : ""}`}
            />
          </div>
        </div>

        {semEstoque && !encerrado && (
          <div className="flex items-center gap-2 rounded-xl px-3 py-2 bg-warning border border-warning-foreground/25 text-warning-foreground text-xs">
            <WarningCircle size={14} weight="fill" className="flex-shrink-0" />
            {item.status_anuncio_item === "ativo" ? "Sem estoque: o Mercado Livre pausa a variação." : "Sem estoque."}
          </div>
        )}

        {!encerrado && (
          <GaleriaVariacao
            imagens={item.imagens}
            rotulo={temAbas ? labelTamanho(item, grupoItens.indexOf(item)) : undefined}
            enviando={idItemEnviandoImagem === item.id_anuncio_item}
            onAdicionar={() => onAdicionarImagem(item.id_anuncio_item)}
            onRemover={(i) => onRemoverImagem(item.id_anuncio_item, i)}
            onMover={(i, d) => onMoverImagem(item.id_anuncio_item, i, d)}
            onDefinirCapa={(i) => onDefinirCapa(item.id_anuncio_item, i)}
          />
        )}
      </div>
    </div>
  );
};

export default CartaoVariacao;

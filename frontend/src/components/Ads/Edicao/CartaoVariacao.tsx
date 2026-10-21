import { ArrowSquareOut, CaretDown, Megaphone, WarningCircle } from "@phosphor-icons/react";
import { OpcaoCombobox } from "@/components/OpcaoCombobox";
import { CamposDoProduto, type AtributoCategoriaCard, type CampoEmbalagem } from "@/components/Products/CartaoDadosProduto";
import type { StatusSalvamento } from "@/hooks/useAutoSalvarDadosProduto";
import type { LinhaGradeModel } from "@/model/anuncioModel";
import { Label } from "@/components/ui/label";
import { CLASSE_CAMPO_COMPACTO, CLASSE_ROTULO, SEM_SPINNER } from "@/components/ui/form-styles";
import { SeletorSegmentado } from "@/components/ui/seletor-segmentado";
import type { AnuncioItemDetalhe } from "@/model/anuncioModel";
import GaleriaVariacao from "./GaleriaVariacao";
import {
  STATUS_DOT_CLASSE,
  STATUS_ITEM_CLASSE,
  STATUS_ITEM_OPCOES,
  badgesAtributos,
  labelTamanho,
  resumoGrupo,
  rotuloStatus,
  valorCor,
} from "./variacoes";

type CampoItem = "valor_venda_anuncio_item" | "quantidade_anuncio_item";

type Props = {
  // Itens do mesmo grupo (mesma cor e gênero); mais de um vira abas por tamanho.
  grupoItens: AnuncioItemDetalhe[];
  idAtivo: number;
  onTrocarAba: (idItem: number) => void;
  // Acordeão: o estado mora na tela, para não se perder quando os grupos se reorganizam.
  colapsado: boolean;
  onAlternar: () => void;
  ehFamilia: boolean;
  onAtualizarItem: (idItem: number, campo: CampoItem, valor: number) => void;
  onAtualizarStatus: (idItem: number, status: "ativo" | "pausado") => void;
  // Variação cuja imagem está subindo agora (o botão dela gira).
  idItemEnviandoImagem: number | null;
  onAdicionarImagem: (idItem: number) => void;
  onRemoverImagem: (idItem: number, indice: number) => void;
  onMoverImagem: (idItem: number, indice: number, direcao: -1 | 1) => void;
  onDefinirCapa: (idItem: number, indice: number) => void;
  // Atributos que a categoria deixa variar (cor, tamanho, desenho): um campo por atributo.
  atributosVariacao: AtributoCategoriaCard[];
  // Valor atual de cada atributo de variação no produto do item.
  valoresVariacao: Record<number, string>;
  // Alteração ainda não salva: valor novo do atributo (por id_atributo) e linha da tabela de
  // medidas escolhida.
  variacaoEditada: Record<number, string>;
  linhaEditada: string | null;
  // Linhas da tabela de medidas do anúncio: o tamanho só pode ser um delas.
  linhasGrade: LinhaGradeModel[];
  onVariacao: (idItem: number, idAtributo: number, valor: string) => void;
  onLinhaGrade: (idItem: number, linha: string, tamanho: string) => void;
  onAcrescentarTamanho: (idItem: number) => void;
  // Campos que são de cada produto: GTIN, SKU, custo e medidas da embalagem.
  gtins: Record<number, string>;
  skus: Record<number, string>;
  custos: Record<number, string>;
  embalagens: Record<number, Record<CampoEmbalagem, string>>;
  statusSalvamento: Record<string, StatusSalvamento>;
  onGtin: (idProduto: number, valor: string) => void;
  onCusto: (idProduto: number, valor: string) => void;
  onMedida: (idProduto: number, campo: CampoEmbalagem, valor: string) => void;
};

const etiqueta = "inline-flex items-center rounded-md bg-card border border-border px-1.5 py-0.5 text-[11px] font-medium text-foreground";

const CartaoVariacao = ({
  grupoItens,
  idAtivo,
  onTrocarAba,
  colapsado,
  onAlternar,
  ehFamilia,
  onAtualizarItem,
  onAtualizarStatus,
  idItemEnviandoImagem,
  onAdicionarImagem,
  onRemoverImagem,
  onMoverImagem,
  onDefinirCapa,
  atributosVariacao,
  valoresVariacao,
  variacaoEditada,
  linhaEditada,
  linhasGrade,
  onVariacao,
  onLinhaGrade,
  onAcrescentarTamanho,
  gtins,
  skus,
  custos,
  embalagens,
  statusSalvamento,
  onGtin,
  onCusto,
  onMedida,
}: Props) => {
  const item = grupoItens.find((i) => i.id_anuncio_item === idAtivo) ?? grupoItens[0];
  const corLabel = valorCor(grupoItens[0].atributos_anuncio_item);
  const generoLabel = grupoItens[0].atributos_anuncio_item?.GENDER;
  const temAbas = grupoItens.length > 1;
  const badges = badgesAtributos(item.atributos_anuncio_item);
  const semEstoque = Number(item.quantidade_anuncio_item) === 0;
  const encerrado = item.status_anuncio_item === "encerrado";
  // Sem cor (item legado ou de produto único), o que identifica o cartão são os atributos ou o nome.
  const semCor = !temAbas && !corLabel;
  const linhaAtual = linhaEditada ?? item.codigo_linha_grade_ml ?? "";
  const valorDe = (idAtributo: number) => variacaoEditada[idAtributo] ?? valoresVariacao[idAtributo] ?? "";
  const alterado = (idAtributo: number) => variacaoEditada[idAtributo] !== undefined && variacaoEditada[idAtributo] !== valoresVariacao[idAtributo];
  const temAlteracao = Object.keys(variacaoEditada).length > 0 || !!linhaEditada;

  return (
    <div className="rounded-xl border-[1.5px] border-border overflow-hidden">
      <div className={`bg-muted/50 px-4 py-2.5 space-y-2 ${colapsado ? "" : "border-b border-border"}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onAlternar}
              title={colapsado ? "Expandir" : "Recolher"}
              aria-expanded={!colapsado}
              className="p-1 -ml-1 rounded text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
            >
              <CaretDown size={14} className={`transition-transform ${colapsado ? "-rotate-90" : ""}`} />
            </button>
            <div className="flex flex-wrap gap-1 min-w-0">
              {semCor && badges.length > 0 ? (
                badges.map((b) => (
                  <span key={b.chave} className={etiqueta}>
                    <span className="text-muted-foreground mr-1">{b.label}:</span>
                    {b.valor}
                  </span>
                ))
              ) : semCor ? (
                <span className="text-sm font-semibold text-foreground truncate" title={item.nome_anuncio_item ?? ""}>
                  {item.nome_anuncio_item || "Item único"}
                </span>
              ) : null}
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
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {temAlteracao && (
              <span className="inline-flex items-center rounded-md bg-warning border border-warning-foreground/25 px-1.5 py-0.5 text-[11px] font-semibold text-warning-foreground">
                Alterado
              </span>
            )}
            <span className="text-xs text-muted-foreground truncate max-w-64">{resumoGrupo(grupoItens)}</span>
          </div>
        </div>

        {temAbas && (
          <div className="flex flex-wrap gap-1">
            {grupoItens.map((it, i) => (
              <button
                key={it.id_anuncio_item}
                type="button"
                onClick={() => onTrocarAba(it.id_anuncio_item)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                  it.id_anuncio_item === item.id_anuncio_item
                    ? "bg-primary-soft text-primary-soft-foreground border-transparent"
                    : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
                title={`Status: ${rotuloStatus(it.status_anuncio_item)}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_CLASSE[it.status_anuncio_item]}`} />
                {labelTamanho(it, i)}
              </button>
            ))}
          </div>
        )}
      </div>

      {!colapsado && (
        <div className={`p-4 space-y-4 transition-colors ${encerrado ? "bg-muted/40" : ""}`}>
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
                  <SeletorSegmentado
                    tamanho="pequeno"
                    valor={item.status_anuncio_item === "ativo" || item.status_anuncio_item === "pausado" ? item.status_anuncio_item : null}
                    onChange={(status) => onAtualizarStatus(item.id_anuncio_item, status)}
                    classeAtiva={(status) => STATUS_ITEM_CLASSE[status]}
                    opcoes={STATUS_ITEM_OPCOES.map((opt) => ({
                      valor: opt.value,
                      rotulo: opt.label,
                      desabilitado: opt.value === "ativo" && semEstoque,
                      dica: opt.value === "ativo" && semEstoque ? "Informe o estoque para ativar." : undefined,
                    }))}
                  />
                )}
              </div>
            )}
          </div>

          {/* Variacao: cor, tamanho e os dados que sao de cada produto. Cada variacao e um anuncio
              proprio no Mercado Livre, entao sao campos dela. */}
          {item.id_produto && (
            <fieldset disabled={encerrado} className="rounded-xl border border-border p-3 space-y-3">
              <p className="text-xs font-bold text-foreground/80">Variação</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {atributosVariacao.map((attr) => (
                  <div key={attr.id_atributo} className="space-y-1.5">
                    <Label htmlFor={`variacao-${attr.id_atributo}-${item.id_anuncio_item}`} className={CLASSE_ROTULO}>
                      {attr.nome_atributo}
                    </Label>
                    {attr.codigo_atributo_ml === "SIZE" && (linhasGrade.length > 0 || !!item.codigo_grade_ml) ? (
                      <select
                        id={`variacao-${attr.id_atributo}-${item.id_anuncio_item}`}
                        disabled={encerrado || (!!item.codigo_grade_ml && linhasGrade.length === 0)}
                        value={linhaAtual}
                        onChange={(e) => {
                          const linha = e.target.value;
                          if (linha === "__acrescentar") {
                            onAcrescentarTamanho(item.id_anuncio_item);
                            return;
                          }
                          const escolhida = linhasGrade.find((l) => l.codigo_linha_grade_ml === linha);
                          onLinhaGrade(item.id_anuncio_item, linha, escolhida?.tamanho ?? "");
                        }}
                        className={`${CLASSE_CAMPO_COMPACTO} ${alterado(attr.id_atributo) ? "border-warning-foreground/40" : ""}`}
                      >
                        {linhasGrade.map((l) => (
                          <option key={l.codigo_linha_grade_ml} value={l.codigo_linha_grade_ml} title={l.descricao ?? ""}>
                            {l.tamanho ?? l.codigo_linha_grade_ml}
                          </option>
                        ))}
                        <option value="__acrescentar">Acrescentar tamanho...</option>
                      </select>
                    ) : (
                      <OpcaoCombobox
                        opcoes={attr.opcoes}
                        restrito={!!attr.codigo_atributo_ml}
                        value={valorDe(attr.id_atributo)}
                        onChange={(valor) => onVariacao(item.id_anuncio_item, attr.id_atributo, valor)}
                        placeholder={attr.codigo_atributo_ml ? "Escolha um valor da lista" : "Escolha ou digite um valor"}
                        inputClassName={`w-full px-4 py-2.5 border border-borda-campo rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring transition-all ${alterado(attr.id_atributo) ? "border-warning-foreground/40" : ""}`}
                      />
                    )}
                  </div>
                ))}
              </div>

              {item.codigo_grade_ml && linhasGrade.length === 0 && (
                <p className="text-xs text-muted-foreground">Não foi possível ler a tabela de medidas.</p>
              )}

              <CamposDoProduto
                prod={{ id_produto: item.id_produto, nome_produto: "" }}
                gtins={gtins}
                skus={skus}
                custos={custos}
                embalagens={embalagens}
                statusSalvamento={statusSalvamento}
                onGtin={onGtin}
                onCusto={onCusto}
                onMedida={onMedida}
              />
            </fieldset>
          )}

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
      )}
    </div>
  );
};

export default CartaoVariacao;

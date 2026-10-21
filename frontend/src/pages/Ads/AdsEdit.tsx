import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { mostrarAvisosML } from "@/lib/avisosML";
import { ArrowClockwise, ArrowSquareOut, FloppyDisk, Megaphone, Plus, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import AdicionarVariacao from "@/components/Ads/AdicionarVariacao";
import { useAnuncioContext } from "@/Context/AdsContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AnuncioDetalheModel, AnuncioItemDetalhe, ImagemAnuncioModel, StatusAnuncio } from "@/model/anuncioModel";
import InformacoesGerais from "@/components/Ads/Edicao/InformacoesGerais";
import CartaoVariacao from "@/components/Ads/Edicao/CartaoVariacao";
import SecaoIndividual from "@/components/Ads/Edicao/SecaoIndividual";
import { agruparItens, badgesAtributos } from "@/components/Ads/Edicao/variacoes";
import { useVoltar } from "@/lib/useVoltar";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const MAX_IMAGEM_BYTES = 10 * 1024 * 1024; // 10MB (limite do ML)
const TIPOS_IMAGEM = ["image/jpeg", "image/png"];

// O ML pode responder 200 e ainda assim não aplicar parte do que foi enviado (ver
// extrairAvisosMercadoLivre no backend). Duração longa porque o usuário sai da tela em seguida.
const mostrarAvisos = (avisos: string[]) => mostrarAvisosML(avisos);

const AdsEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const voltar = useVoltar("/anuncios");
  const { buscarDetalheAnuncio, editarAnuncio, enviarImagemAnuncio } = useAnuncioContext();
  const { setDirty } = useUnsavedChanges();
  const inputImagemRef = useRef<HTMLInputElement>(null);

  const [anuncio, setAnuncio] = useState<AnuncioDetalheModel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  // Campos editáveis
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [status, setStatus] = useState<StatusAnuncio>("ativo");
  const [itens, setItens] = useState<AnuncioItemDetalhe[]>([]);
  const [adicionando, setAdicionando] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<Record<string, number>>({});
  // Cartões recolhidos por chave de grupo. Sem entrada, o grupo começa recolhido.
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});

  // Imagem sendo enviada agora: qual item é o destino (galeria própria) e se está em andamento.
  const [idItemUpload, setIdItemUpload] = useState<number | null>(null);
  const [enviandoImagemItem, setEnviandoImagemItem] = useState<number | null>(null);

  async function carregar() {
    if (!id) return;
    try {
      setCarregando(true);
      const det = await buscarDetalheAnuncio(id);
      setAnuncio(det);
      setTitulo(det.titulo_anuncio);
      setDescricao(det.descricao_anuncio ?? "");
      setStatus(det.status_anuncio === "rascunho" ? "ativo" : det.status_anuncio);
      setItens(
        det.itens.map((i) => ({
          ...i,
          valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item),
          imagens: [...i.imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem),
        })),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar anúncio.");
      navigate("/anuncios", { replace: true });
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    return () => setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Depois de publicar variações novas, acrescenta só elas à tela: recarregar tudo descartaria o que
  // o usuário editou e ainda não salvou. O status do anúncio-pai vem junto porque pode ter passado de
  // pausado a ativo — manter o antigo e salvar depois pausaria a família inteira.
  async function incorporarNovasVariacoes() {
    if (!id) return;
    try {
      const det = await buscarDetalheAnuncio(id);
      setAnuncio(det);
      if (det.status_anuncio !== "rascunho") setStatus(det.status_anuncio);
      setItens((prev) => {
        const conhecidos = new Set(prev.map((i) => i.id_anuncio_item));
        const novos = det.itens
          .filter((i) => !conhecidos.has(i.id_anuncio_item))
          .map((i) => ({
            ...i,
            valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item),
            imagens: [...i.imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem),
          }));
        return [...prev, ...novos];
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao recarregar as variações.");
    }
  }

  function atualizarItem(idItem: number, campo: "valor_venda_anuncio_item" | "quantidade_anuncio_item", valor: number) {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, [campo]: valor } : i)));
  }

  function atualizarStatusItem(idItem: number, statusItem: "ativo" | "pausado") {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, status_anuncio_item: statusItem } : i)));
    setDirty(true);
  }

  function atualizarImagensItem(idItem: number, atualizador: (imgs: ImagemAnuncioModel[]) => ImagemAnuncioModel[]) {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, imagens: atualizador(i.imagens) } : i)));
    setDirty(true);
  }

  async function adicionarImagensItem(idItem: number, arquivos: FileList | null) {
    if (!arquivos || arquivos.length === 0) return;

    setEnviandoImagemItem(idItem);
    try {
      for (const arquivo of Array.from(arquivos)) {
        if (!TIPOS_IMAGEM.includes(arquivo.type)) {
          toast.error(`"${arquivo.name}": use JPG, JPEG ou PNG.`);
          continue;
        }
        if (arquivo.size > MAX_IMAGEM_BYTES) {
          toast.error(`"${arquivo.name}": máximo 10MB.`);
          continue;
        }
        const { url } = await enviarImagemAnuncio(arquivo);
        atualizarImagensItem(idItem, (imgs) => [
          ...imgs,
          { id_imagem: -Date.now(), url_imagem: url, ordem_exibicao_imagem: imgs.length },
        ]);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setEnviandoImagemItem(null);
      if (inputImagemRef.current) inputImagemRef.current.value = "";
    }
  }

  function definirCapaItem(idItem: number, indice: number) {
    atualizarImagensItem(idItem, (imgs) => {
      const copia = [...imgs];
      const [img] = copia.splice(indice, 1);
      copia.unshift(img);
      return copia.map((im, i) => ({ ...im, ordem_exibicao_imagem: i }));
    });
  }

  function moverImagemItem(idItem: number, indice: number, direcao: -1 | 1) {
    atualizarImagensItem(idItem, (imgs) => {
      const destino = indice + direcao;
      if (destino < 0 || destino >= imgs.length) return imgs;
      const copia = [...imgs];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia.map((im, i) => ({ ...im, ordem_exibicao_imagem: i }));
    });
  }

  function removerImagemItem(idItem: number, indice: number) {
    atualizarImagensItem(idItem, (imgs) => imgs.filter((_, i) => i !== indice).map((im, i) => ({ ...im, ordem_exibicao_imagem: i })));
  }

  async function salvar() {
    if (!anuncio || !id) return;

    if (!titulo.trim()) {
      toast.error("O título não pode ficar vazio.");
      return;
    }
    if (itens.some((i) => i.valor_venda_anuncio_item < 0 || i.quantidade_anuncio_item < 0)) {
      toast.error("Preço e quantidade não podem ser negativos.");
      return;
    }
    if (itens.some((i) => i.status_anuncio_item === "ativo" && i.quantidade_anuncio_item === 0)) {
      toast.error("Informe uma quantidade em estoque antes de ativar uma variação.");
      return;
    }
    if (itens.some((i) => i.status_anuncio_item !== "encerrado" && i.imagens.length === 0)) {
      toast.error("Cada variação precisa de ao menos uma imagem.");
      return;
    }

    setSalvando(true);
    const toastId = toast.loading("Salvando alterações...");
    try {
      const { avisos } = await editarAnuncio(id, {
        titulo_anuncio: titulo.trim(),
        descricao_anuncio: descricao,
        status_anuncio: status,
        itens: itens.map((i) => ({
          id_anuncio_item: i.id_anuncio_item,
          valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item),
          quantidade_anuncio_item: Number(i.quantidade_anuncio_item),
          status_anuncio_item: i.status_anuncio_item === "encerrado" ? undefined : i.status_anuncio_item,
          imagens: i.imagens.map((img, ordem) => ({ url_imagem: img.url_imagem, ordem_exibicao_imagem: ordem })),
        })),
      });

      toast.success("Anúncio atualizado com sucesso.", { id: toastId });
      setDirty(false);
      mostrarAvisos(avisos);
      voltar({ semConfirmar: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.", { id: toastId });
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <div className={CLASSE_PAGINA}>
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground py-24">
          <ArrowClockwise className="h-6 w-6 animate-spin" />
          <span className="text-sm">Carregando anúncio...</span>
        </div>
      </div>
    );
  }

  if (!anuncio) return null;

  const ehFamilia = anuncio.codigo_anuncio.startsWith("FAM-");
  const grupos = agruparItens(itens);
  // Anúncio de um item só dispensa o cartão de variação. Um MLB legado com várias variações (sem FAM-)
  // continua com os cartões, senão as demais sumiriam da tela.
  const itemUnico = !ehFamilia && itens.length === 1 ? itens[0] : null;
  const estaColapsado = (chave: string) => colapsados[chave] ?? true;

  return (
    <div className={CLASSE_PAGINA} onChangeCapture={() => setDirty(true)}>
      <input
        ref={inputImagemRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        className="hidden"
        onChange={(e) => idItemUpload !== null && adicionarImagensItem(idItemUpload, e.target.files)}
      />

      <header className="mb-6 md:mb-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <BotaoVoltar rotaReserva="/anuncios" />
          <div className="min-w-0">
            <p className="text-lg font-semibold text-foreground truncate">{anuncio.titulo_anuncio}</p>
            <p className="text-sm text-muted-foreground mt-0.5 truncate">
              <span className="font-mono">{anuncio.codigo_anuncio}</span>
              <span className="mx-1.5">·</span>
              {itemUnico ? "Anúncio único" : `${itens.length} ${itens.length === 1 ? "variação" : "variações"}`}
            </p>
          </div>
        </div>
        {anuncio.permalink_anuncio && (
          <Button variant="outline" asChild className="gap-2 flex-shrink-0">
            <a href={anuncio.permalink_anuncio} target="_blank" rel="noopener noreferrer">
              <ArrowSquareOut size={15} />
              <span className="hidden sm:inline">Ver no ML</span>
            </a>
          </Button>
        )}
      </header>

      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-2.5">
          <div className="rounded-lg bg-primary/10 p-1.5">
            <Megaphone className="size-4 text-primary" />
          </div>
          <div>
            <div className="text-base font-bold text-foreground">Editar anúncio</div>
            <div className="text-sm text-muted-foreground mt-0.5">
              {itemUnico ? "Nome, status, descrição, preço, estoque e imagens." : "Nome e descrição valem para todas as variações."}
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-6">
          {anuncio.familias_separadas_ml && (
            <div className="flex items-center gap-2 rounded-xl px-3 py-2 bg-warning border border-warning-foreground/25 text-warning-foreground text-xs">
              <WarningCircle size={14} weight="fill" className="flex-shrink-0" />
              <span>Estas variações estão em páginas separadas no Mercado Livre.</span>
            </div>
          )}

          <InformacoesGerais
            ehFamilia={ehFamilia}
            itens={itens}
            titulo={titulo}
            onTitulo={setTitulo}
            descricao={descricao}
            onDescricao={setDescricao}
            status={status}
            onStatus={setStatus}
          />

          <div className="border-t border-border" />

          {itemUnico ? (
            <SecaoIndividual
              item={itemUnico}
              onAtualizarItem={atualizarItem}
              enviandoImagem={enviandoImagemItem === itemUnico.id_anuncio_item}
              onAdicionarImagem={() => { setIdItemUpload(itemUnico.id_anuncio_item); inputImagemRef.current?.click(); }}
              onRemoverImagem={(i) => removerImagemItem(itemUnico.id_anuncio_item, i)}
              onMoverImagem={(i, d) => moverImagemItem(itemUnico.id_anuncio_item, i, d)}
              onDefinirCapa={(i) => definirCapaItem(itemUnico.id_anuncio_item, i)}
            />
          ) : (
            /* Cada variação é dona da própria galeria no Mercado Livre; o anúncio em si não tem
               imagens. As que só diferem por tamanho (mesma cor) ficam num cartão só, com abas. */
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-foreground">Variações</h2>
                {ehFamilia && !adicionando && (
                  <Button variant="outline" className="gap-1.5 flex-shrink-0" onClick={() => setAdicionando(true)}>
                    <Plus size={16} /> Adicionar variação
                  </Button>
                )}
              </div>

              {ehFamilia && adicionando && (
                <AdicionarVariacao
                  idAnuncio={id!}
                  precoSugerido={itens[0] ? Number(itens[0].valor_venda_anuncio_item) : 0}
                  fontesFotos={itens
                    .filter((i) => i.imagens.length > 0)
                    .map((i) => ({
                      rotulo: badgesAtributos(i.atributos_anuncio_item).map((b) => b.valor).join(" / ") || i.nome_anuncio_item || i.codigo_anuncio_item,
                      imagens: i.imagens.map((img) => img.url_imagem),
                    }))}
                  codigoGradeAnuncio={itens.find((i) => i.codigo_grade_ml)?.codigo_grade_ml ?? null}
                  onFechar={() => setAdicionando(false)}
                  onAdicionado={(avisos) => { setAdicionando(false); mostrarAvisos(avisos); incorporarNovasVariacoes(); }}
                />
              )}

              {itens.length === 0 ? (
                <div className="flex flex-col items-center gap-2 text-muted-foreground py-8">
                  <Megaphone className="h-5 w-5" />
                  <span className="text-sm">Nenhum item neste anúncio.</span>
                </div>
              ) : (
                grupos.map(([chave, grupoItens]) => (
                  <CartaoVariacao
                    key={chave}
                    grupoItens={grupoItens}
                    idAtivo={abaAtiva[chave] ?? grupoItens[0].id_anuncio_item}
                    onTrocarAba={(idItem) => {
                      setAbaAtiva((prev) => ({ ...prev, [chave]: idItem }));
                      setColapsados((prev) => ({ ...prev, [chave]: false }));
                    }}
                    colapsado={estaColapsado(chave)}
                    onAlternar={() => setColapsados((prev) => ({ ...prev, [chave]: !estaColapsado(chave) }))}
                    ehFamilia={ehFamilia}
                    onAtualizarItem={atualizarItem}
                    onAtualizarStatus={atualizarStatusItem}
                    idItemEnviandoImagem={enviandoImagemItem}
                    onAdicionarImagem={(idItem) => { setIdItemUpload(idItem); inputImagemRef.current?.click(); }}
                    onRemoverImagem={removerImagemItem}
                    onMoverImagem={moverImagemItem}
                    onDefinirCapa={definirCapaItem}
                  />
                ))
              )}
            </section>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border bg-muted flex items-center justify-end gap-3">
          <Button onClick={salvar} disabled={salvando} className="gap-2 px-6">
            <FloppyDisk size={16} />
            {salvando ? "Salvando..." : "Salvar alterações"}
          </Button>
          <Button variant="outline" onClick={() => voltar({ semConfirmar: true })} disabled={salvando}>
            Cancelar
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AdsEdit;

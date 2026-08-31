import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowClockwise, ArrowSquareOut, FloppyDisk, Megaphone, UploadSimple, Star, CaretLeft, CaretRight, Trash, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useAnuncioContext } from "@/Context/AdsContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AnuncioDetalheModel, AnuncioItemDetalhe, StatusAnuncio } from "@/model/anuncioModel";

const MAX_IMAGEM_BYTES = 10 * 1024 * 1024; // 10MB (limite do ML)
const TIPOS_IMAGEM = ["image/jpeg", "image/png"];

const STATUS_OPCOES: { value: StatusAnuncio; label: string }[] = [
  { value: "ativo", label: "Ativo" },
  { value: "pausado", label: "Pausado" },
  { value: "encerrado", label: "Encerrado" },
];

// Status por item só aceita ativo/pausado por aqui: reabrir um item encerrado no ML normalmente
// não é possível, então esse estado fica só informativo (ver STATUS_CLASS abaixo).
const STATUS_ITEM_OPCOES: { value: "ativo" | "pausado"; label: string }[] = [
  { value: "ativo", label: "Ativo" },
  { value: "pausado", label: "Pausado" },
];

const STATUS_ITEM_CLASSE: Record<"ativo" | "pausado" | "encerrado", string> = {
  ativo: "bg-emerald-100 text-emerald-700 border-emerald-200",
  pausado: "bg-amber-100 text-amber-700 border-amber-200",
  encerrado: "bg-muted text-muted-foreground border-border",
};

// Atributos de variação guardados por item (ver mapearAtributosVariacao no backend). Cor cai em
// COLOR ou MAIN_COLOR conforme o que o ML devolveu — nunca os dois ao mesmo tempo.
const LABEL_ATRIBUTO: Record<string, string> = {
  COLOR: "Cor",
  MAIN_COLOR: "Cor",
  SIZE: "Tamanho",
  GENDER: "Gênero",
};

const badgesAtributos = (atributos: Record<string, string> | null): { chave: string; label: string; valor: string }[] => {
  if (!atributos) return [];
  const chaves = ["COLOR", "MAIN_COLOR", "SIZE", "GENDER"].filter((c) => atributos[c]);
  const vistos = new Set<string>();
  const badges: { chave: string; label: string; valor: string }[] = [];
  for (const chave of chaves) {
    const label = LABEL_ATRIBUTO[chave];
    if (vistos.has(label)) continue; // COLOR e MAIN_COLOR mapeiam pro mesmo rótulo "Cor"
    vistos.add(label);
    badges.push({ chave, label, valor: atributos[chave] });
  }
  return badges;
};

// O ML pode responder 200 e ainda assim não aplicar parte do que foi enviado (ver
// extrairAvisosMercadoLivre no backend). Duração longa porque o usuário sai da tela em seguida.
const mostrarAvisos = (avisos: string[]) => {
  for (const aviso of avisos) {
    toast(aviso, { icon: "⚠️", duration: 12000 });
  }
};

const AdsEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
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
  const [imagens, setImagens] = useState<string[]>([]); // URLs, ordem = posição (0 = capa)
  const [enviandoImagem, setEnviandoImagem] = useState(false);

  async function carregar() {
    if (!id) return;
    try {
      setCarregando(true);
      const det = await buscarDetalheAnuncio(id);
      setAnuncio(det);
      setTitulo(det.titulo_anuncio);
      setDescricao(det.descricao_anuncio ?? "");
      setStatus(det.status_anuncio === "rascunho" ? "ativo" : det.status_anuncio);
      setItens(det.itens.map((i) => ({ ...i, valor_venda_anuncio_item: Number(i.valor_venda_anuncio_item) })));
      setImagens(
        [...det.imagens]
          .sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem)
          .map((img) => img.url_imagem),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar anúncio.");
      navigate("/anuncios");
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

  function atualizarItem(idItem: number, campo: "valor_venda_anuncio_item" | "quantidade_anuncio_item", valor: number) {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, [campo]: valor } : i)));
  }

  function atualizarStatusItem(idItem: number, statusItem: "ativo" | "pausado") {
    setItens((prev) => prev.map((i) => (i.id_anuncio_item === idItem ? { ...i, status_anuncio_item: statusItem } : i)));
    setDirty(true);
  }

  async function adicionarImagens(arquivos: FileList | null) {
    if (!arquivos || arquivos.length === 0) return;

    setEnviandoImagem(true);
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
        setImagens((prev) => [...prev, url]);
        setDirty(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setEnviandoImagem(false);
      if (inputImagemRef.current) inputImagemRef.current.value = "";
    }
  }

  function definirCapa(indice: number) {
    setImagens((prev) => {
      const copia = [...prev];
      const [img] = copia.splice(indice, 1);
      copia.unshift(img);
      return copia;
    });
    setDirty(true);
  }

  function moverImagem(indice: number, direcao: -1 | 1) {
    setImagens((prev) => {
      const destino = indice + direcao;
      if (destino < 0 || destino >= prev.length) return prev;
      const copia = [...prev];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia;
    });
    setDirty(true);
  }

  function removerImagem(indice: number) {
    setImagens((prev) => prev.filter((_, i) => i !== indice));
    setDirty(true);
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
    if (imagens.length === 0) {
      toast.error("O anúncio precisa de ao menos uma imagem.");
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
        })),
        imagens: imagens.map((url, i) => ({ url_imagem: url, ordem_exibicao_imagem: i })),
      });

      toast.success("Anúncio atualizado com sucesso.", { id: toastId });
      setDirty(false);
      mostrarAvisos(avisos);
      navigate("/anuncios");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.", { id: toastId });
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <div className="px-4 py-6 md:p-8 flex-1 w-full mx-auto max-w-3xl">
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground py-24">
          <ArrowClockwise className="h-6 w-6 animate-spin" />
          <span className="text-sm">Carregando anúncio...</span>
        </div>
      </div>
    );
  }

  if (!anuncio) return null;

  const ehFamilia = anuncio.codigo_anuncio.startsWith("FAM-");
  const resumoStatusItens = ehFamilia
    ? (["ativo", "pausado", "encerrado"] as const)
        .map((s) => ({ s, n: itens.filter((i) => i.status_anuncio_item === s).length }))
        .filter((r) => r.n > 0)
    : [];

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-3xl" onChangeCapture={() => setDirty(true)}>
      {/* Cabeçalho */}
      <div className="flex items-center justify-between mb-6 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="outline" size="icon" className="h-9 w-9 flex-shrink-0" onClick={() => navigate("/anuncios")} title="Voltar">
            <ArrowLeft size={16} />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-foreground truncate">Editar Anúncio</h1>
            <p className="text-xs text-muted-foreground font-mono">{anuncio.codigo_anuncio}</p>
          </div>
        </div>
        {anuncio.permalink_anuncio && (
          <a href={anuncio.permalink_anuncio} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" className="gap-2">
              <ArrowSquareOut size={15} />
              <span className="hidden sm:inline">Ver no ML</span>
            </Button>
          </a>
        )}
      </div>

      {/* Dados gerais */}
      <div className="bg-card rounded-xl shadow-sm border border-border p-5 mb-6">
        <h2 className="text-sm font-bold text-foreground mb-4">Informações gerais</h2>

        {/* O campo é o nome (family_name), não o título: o Mercado Livre monta o título somando os
            atributos de variação a este nome. Por isso continua editável mesmo com venda — o que o
            ML congela após a primeira venda é o título derivado, não o nome. */}
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Nome</label>
        <input
          type="text"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          maxLength={60}
          className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all mb-1"
        />
        <p className="text-[11px] text-muted-foreground mb-4">
          {titulo.length}/60 caracteres — nome genérico, sem cor e sem tamanho: o Mercado Livre os
          acrescenta para formar o título.
          {anuncio.codigo_anuncio.startsWith("FAM-") && " A mudança vale para todas as variações da família."}
        </p>

        {ehFamilia ? (
          <>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Status</label>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              {resumoStatusItens.map(({ s, n }) => (
                <span key={s} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_ITEM_CLASSE[s]}`}>
                  {n} {STATUS_OPCOES.find((o) => o.value === s)?.label.toLowerCase()}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground mb-4">
              Cada variação da família tem seu próprio status — ajuste em "Variações", mais abaixo.
            </p>
          </>
        ) : (
          <>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusAnuncio)}
              className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all mb-4"
            >
              {STATUS_OPCOES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </>
        )}

        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Descrição</label>
        <textarea
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          rows={6}
          className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all resize-y"
          placeholder="Descrição do anúncio..."
        />
      </div>

      {/* Galeria de imagens */}
      <div className="bg-card rounded-xl shadow-sm border border-border p-5 mb-6">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-bold text-foreground">Imagens</h2>
          <input
            ref={inputImagemRef}
            type="file"
            accept="image/jpeg,image/png"
            multiple
            className="hidden"
            onChange={(e) => adicionarImagens(e.target.files)}
          />
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={enviandoImagem}
            onClick={() => inputImagemRef.current?.click()}
          >
            {enviandoImagem ? <ArrowClockwise size={15} className="animate-spin" /> : <UploadSimple size={15} />}
            {enviandoImagem ? "Enviando..." : "Adicionar"}
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground mb-4">
          JPG/PNG, até 10MB, mín. 500×500px. A primeira imagem é a capa.
        </p>

        {imagens.length === 0 ? (
          <div className="flex flex-col items-center gap-2 text-muted-foreground py-8 border border-dashed border-border rounded-lg">
            <Megaphone className="h-5 w-5" />
            <span className="text-sm">Nenhuma imagem. Adicione ao menos uma.</span>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {imagens.map((url, i) => (
              <div
                key={url}
                className={`group relative aspect-square rounded-lg overflow-hidden border ${i === 0 ? "border-primary ring-1 ring-primary" : "border-border"}`}
              >
                <img src={url} alt={`Imagem ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />

                {i === 0 && (
                  <span className="absolute top-1 left-1 flex items-center gap-1 rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    <Star size={10} weight="fill" /> Capa
                  </span>
                )}

                {/* Controles */}
                <div className="absolute inset-0 flex flex-col justify-between p-1 opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => removerImagem(i)}
                      title="Remover"
                      className="p-1 rounded bg-card/90 text-destructive hover:bg-card"
                    >
                      <Trash size={13} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => moverImagem(i, -1)}
                      disabled={i === 0}
                      title="Mover para trás"
                      className="p-1 rounded bg-card/90 text-foreground hover:bg-card disabled:opacity-30"
                    >
                      <CaretLeft size={13} />
                    </button>
                    {i !== 0 && (
                      <button
                        type="button"
                        onClick={() => definirCapa(i)}
                        title="Definir como capa"
                        className="p-1 rounded bg-card/90 text-primary hover:bg-card"
                      >
                        <Star size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => moverImagem(i, 1)}
                      disabled={i === imagens.length - 1}
                      title="Mover para frente"
                      className="p-1 rounded bg-card/90 text-foreground hover:bg-card disabled:opacity-30"
                    >
                      <CaretRight size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Itens / variações */}
      <div className="bg-card rounded-xl shadow-sm border border-border p-5 mb-6">
        <div className="flex items-baseline justify-between mb-1">
          <h2 className="text-sm font-bold text-foreground">
            {ehFamilia ? "Variações" : "Preço e estoque"}
          </h2>
          {ehFamilia && (
            <span className="text-[11px] text-muted-foreground">{itens.length} {itens.length === 1 ? "variação" : "variações"}</span>
          )}
        </div>
        {ehFamilia && (
          <p className="text-[11px] text-muted-foreground mb-4">
            Preço, estoque e status de cada variação são independentes no Mercado Livre.
          </p>
        )}

        {itens.length === 0 ? (
          <div className="flex flex-col items-center gap-2 text-muted-foreground py-8">
            <Megaphone className="h-5 w-5" />
            <span className="text-sm">Nenhum item neste anúncio.</span>
          </div>
        ) : (
          <div className={`space-y-3 ${ehFamilia ? "mt-2" : ""}`}>
            {itens.map((item) => {
              const badges = badgesAtributos(item.atributos_anuncio_item);
              const semEstoque = Number(item.quantidade_anuncio_item) === 0;
              const encerrado = item.status_anuncio_item === "encerrado";

              return (
                <div
                  key={item.id_anuncio_item}
                  className={`rounded-lg border p-3 transition-colors ${
                    encerrado ? "border-border bg-muted/40 opacity-70" : "border-border"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 rounded-lg bg-muted border border-border flex-shrink-0 overflow-hidden">
                      {item.thumbnail ? (
                        <img src={item.thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <Megaphone className="h-4 w-4 text-border" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      {badges.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mb-1">
                          {badges.map((b) => (
                            <span
                              key={b.chave}
                              className="inline-flex items-center rounded-md bg-muted border border-border px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                            >
                              <span className="text-muted-foreground mr-1">{b.label}:</span>{b.valor}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm font-medium text-foreground truncate" title={item.nome_anuncio_item ?? ""}>
                          {item.nome_anuncio_item || "Item único"}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground font-mono truncate">{item.codigo_anuncio_item}</p>
                    </div>

                    {ehFamilia && (
                      <div className="flex-shrink-0">
                        {encerrado ? (
                          <span className={`inline-flex items-center px-2 py-1 rounded-md text-[11px] font-semibold border ${STATUS_ITEM_CLASSE.encerrado}`}>
                            Encerrado
                          </span>
                        ) : (
                          <div className="flex rounded-lg border border-border overflow-hidden text-[11px]">
                            {STATUS_ITEM_OPCOES.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={opt.value === "ativo" && semEstoque}
                                title={opt.value === "ativo" && semEstoque ? "Sem estoque: informe uma quantidade para ativar" : undefined}
                                onClick={() => atualizarStatusItem(item.id_anuncio_item, opt.value)}
                                className={`px-2.5 py-1.5 font-semibold transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                                  item.status_anuncio_item === opt.value
                                    ? opt.value === "ativo"
                                      ? "bg-emerald-600 text-white"
                                      : "bg-amber-500 text-white"
                                    : "bg-muted text-muted-foreground hover:bg-muted/70"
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

                  <div className="flex items-center gap-3 mt-3">
                    <div className="flex flex-col gap-1 flex-1">
                      <label className="text-[10px] font-semibold text-muted-foreground uppercase">Preço (R$)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={encerrado}
                        value={item.valor_venda_anuncio_item}
                        onChange={(e) => atualizarItem(item.id_anuncio_item, "valor_venda_anuncio_item", Number(e.target.value))}
                        className="w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
                      />
                    </div>

                    <div className="flex flex-col gap-1 flex-1">
                      <label className="text-[10px] font-semibold text-muted-foreground uppercase">Estoque</label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        disabled={encerrado}
                        value={item.quantidade_anuncio_item}
                        onChange={(e) => atualizarItem(item.id_anuncio_item, "quantidade_anuncio_item", Number(e.target.value))}
                        className={`w-full border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 ${
                          semEstoque && !encerrado ? "border-amber-300" : "border-border"
                        }`}
                      />
                    </div>
                  </div>

                  {semEstoque && !encerrado && (
                    <p className="flex items-center gap-1 text-[11px] text-amber-700 mt-2">
                      <WarningCircle size={12} weight="fill" /> Sem estoque{item.status_anuncio_item === "ativo" ? " — o Mercado Livre pausa automaticamente" : ""}.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ações */}
      <div className="flex justify-end gap-2">
        <Button onClick={salvar} disabled={salvando} className="gap-2">
          <FloppyDisk size={16} />
          {salvando ? "Salvando..." : "Salvar alterações"}
        </Button>
        <Button variant="outline" onClick={() => navigate("/anuncios")} disabled={salvando}>
          Cancelar
        </Button>
      </div>
    </div>
  );
};

export default AdsEdit;

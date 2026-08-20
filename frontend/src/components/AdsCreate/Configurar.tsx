import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { UploadSimple, Star, CaretLeft, CaretRight, Trash, ArrowClockwise, Package } from "@phosphor-icons/react";

import { useAnuncioContext } from "@/Context/AdsContext";
import type { AtributoProdutoMLModel, CriacaoAnuncioModel } from "@/model/anuncioModel";

const MAX_IMAGEM_BYTES = 10 * 1024 * 1024;
const TIPOS_IMAGEM = ["image/jpeg", "image/png"];

type AtributoCategoria = {
  id_atributo: number;
  nome_atributo: string;
  codigo_atributo_ml: string | null;
  obrigatorio_categoria_atributo: boolean | number;
  variante_categoria_atributo: boolean | number;
};

function fmt(n: number) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}

const Configurar = () => {
  const { selecaoCriacao, setCurrentStep, setDadosCriacao, enviarImagemAnuncio } = useAnuncioContext();

  const nome = selecaoCriacao?.tipo === "produto" ? selecaoCriacao.produto.nome_produto : selecaoCriacao?.familia.familia.nome_familia ?? "";
  const idCategoria = selecaoCriacao?.tipo === "produto"
    ? selecaoCriacao.produto.id_categoria
    : selecaoCriacao?.familia.produtos[0]?.id_categoria;

  const [titulo, setTitulo] = useState(nome.slice(0, 60));
  const [descricao, setDescricao] = useState("");
  const [tipoAnuncio, setTipoAnuncio] = useState<"classico" | "premium">("classico");
  const [imagens, setImagens] = useState<string[]>([]);
  const [enviandoImagem, setEnviandoImagem] = useState(false);
  const inputImagemRef = useRef<HTMLInputElement>(null);

  // Produto único
  const [preco, setPreco] = useState("");
  const [quantidade, setQuantidade] = useState(
    selecaoCriacao?.tipo === "produto" ? selecaoCriacao.produto.quantidade_produto : 0,
  );

  // Família: preço/quantidade por membro
  const [itensFamilia, setItensFamilia] = useState<Record<number, { preco: string; quantidade: number }>>(
    selecaoCriacao?.tipo === "familia"
      ? Object.fromEntries(selecaoCriacao.familia.produtos.map((p) => [p.id_produto, { preco: "", quantidade: p.quantidade_produto }]))
      : {},
  );

  const [atributosCategoria, setAtributosCategoria] = useState<AtributoCategoria[] | null>(null);
  const [nomeCategoria, setNomeCategoria] = useState("");
  const [carregandoCategoria, setCarregandoCategoria] = useState(true);

  // Atributos do produto único (a família já vem com atributos por membro em selecaoCriacao)
  const [atributosProduto, setAtributosProduto] = useState<AtributoProdutoMLModel[]>([]);

  useEffect(() => {
    if (!idCategoria) return;
    (async () => {
      setCarregandoCategoria(true);
      try {
        const res = await fetch(`/api/categorias/${idCategoria}`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar categoria.");
        setAtributosCategoria(data.atributos ?? []);
        setNomeCategoria(data.categoria?.nome_categoria ?? "");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao carregar atributos da categoria.");
      } finally {
        setCarregandoCategoria(false);
      }
    })();
  }, [idCategoria]);

  useEffect(() => {
    if (selecaoCriacao?.tipo !== "produto") return;
    (async () => {
      try {
        const res = await fetch(`/api/produtos/${selecaoCriacao.produto.id_produto}`, { credentials: "include" });
        const data = await res.json();
        if (res.ok) setAtributosProduto(data.atributos ?? []);
      } catch {
        // segue sem atributos — o bloqueio de obrigatórios abaixo cobre o caso
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selecaoCriacao?.tipo === "produto" ? selecaoCriacao.produto.id_produto : null]);

  if (!selecaoCriacao) {
    return <p className="text-sm text-muted-foreground">Nenhum item selecionado. Volte e escolha um produto ou família.</p>;
  }

  const atributosObrigatorios = (atributosCategoria ?? []).filter((a) => a.obrigatorio_categoria_atributo);

  function faltantesPara(atributosValor: { id_atributo: number; valor: string }[]): string[] {
    const preenchidos = new Set(atributosValor.filter((a) => a.valor).map((a) => a.id_atributo));
    return atributosObrigatorios
      .filter((a) => !preenchidos.has(a.id_atributo) || !a.codigo_atributo_ml)
      .map((a) => a.nome_atributo);
  }

  const faltantes = selecaoCriacao.tipo === "produto"
    ? faltantesPara(atributosProduto)
    : Array.from(new Set(selecaoCriacao.familia.produtos.flatMap((p) => faltantesPara(p.atributos).map((n) => `${p.nome_produto}: ${n}`))));

  const categoriaDivergente = selecaoCriacao.tipo === "familia" &&
    selecaoCriacao.familia.produtos.some((p) => p.id_categoria !== idCategoria);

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
  }

  function moverImagem(indice: number, direcao: -1 | 1) {
    setImagens((prev) => {
      const destino = indice + direcao;
      if (destino < 0 || destino >= prev.length) return prev;
      const copia = [...prev];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia;
    });
  }

  function removerImagem(indice: number) {
    setImagens((prev) => prev.filter((_, i) => i !== indice));
  }

  function avancar() {
    if (!selecaoCriacao) return;

    if (!titulo.trim()) {
      toast.error("Informe o título do anúncio.");
      return;
    }
    if (imagens.length === 0) {
      toast.error("Adicione ao menos uma imagem.");
      return;
    }
    if (faltantes.length > 0) {
      toast.error("Complete os atributos obrigatórios da categoria no cadastro do produto antes de anunciar.");
      return;
    }
    if (categoriaDivergente) {
      toast.error("Os produtos da família precisam estar na mesma categoria para anunciar juntos.");
      return;
    }

    const imagensPayload = imagens.map((url_imagem, i) => ({ url_imagem, ordem_exibicao_imagem: i }));

    let dados: CriacaoAnuncioModel;

    if (selecaoCriacao.tipo === "produto") {
      const precoNum = parseFloat(preco.replace(",", "."));
      if (!precoNum || precoNum <= 0) {
        toast.error("Informe um valor de venda válido.");
        return;
      }
      if (quantidade <= 0 || quantidade > selecaoCriacao.produto.quantidade_produto) {
        toast.error(`Quantidade deve ser entre 1 e ${selecaoCriacao.produto.quantidade_produto} (estoque do produto).`);
        return;
      }
      dados = {
        tipo_origem_anuncio: "produto",
        id_produto: selecaoCriacao.produto.id_produto,
        titulo_anuncio: titulo.trim(),
        descricao_anuncio: descricao || undefined,
        tipo_anuncio: tipoAnuncio,
        valor_venda_anuncio_item: precoNum,
        quantidade_anuncio_item: quantidade,
        imagens: imagensPayload,
      };
    } else {
      const itens = selecaoCriacao.familia.produtos.map((p) => {
        const item = itensFamilia[p.id_produto];
        return {
          id_produto: p.id_produto,
          valor_venda_anuncio_item: parseFloat((item?.preco ?? "").replace(",", ".")),
          quantidade_anuncio_item: item?.quantidade ?? 0,
        };
      });
      if (itens.some((i) => !i.valor_venda_anuncio_item || i.valor_venda_anuncio_item <= 0)) {
        toast.error("Informe um valor de venda válido para todos os produtos da família.");
        return;
      }
      if (itens.some((i) => i.quantidade_anuncio_item <= 0)) {
        toast.error("Informe uma quantidade válida para todos os produtos da família.");
        return;
      }
      dados = {
        tipo_origem_anuncio: "familia",
        id_familia: selecaoCriacao.familia.familia.id_familia,
        titulo_anuncio: titulo.trim(),
        descricao_anuncio: descricao || undefined,
        tipo_anuncio: tipoAnuncio,
        itens,
        imagens: imagensPayload,
      };
    }

    setDadosCriacao(dados);
    setCurrentStep(3);
  }

  return (
    <div>
      {/* Selected item bar */}
      <div className="flex items-center gap-3 bg-card border border-border shadow-sm rounded-xl px-4 py-3 mb-5">
        <div className="w-10 h-10 rounded-lg bg-muted border border-border flex-shrink-0 flex items-center justify-center">
          <Package className="w-5 h-5 text-border" strokeWidth={1.5} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-foreground truncate">{nome}</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {selecaoCriacao.tipo === "familia" ? "Família" : "Individual"} · {carregandoCategoria ? "carregando categoria..." : nomeCategoria}
          </div>
        </div>
        <button type="button" onClick={() => setCurrentStep(1)} className="text-xs font-semibold text-primary hover:underline flex-shrink-0">Trocar</button>
      </div>

      {faltantes.length > 0 && !carregandoCategoria && (
        <div className="mb-5 rounded-xl border border-warning-foreground/25 bg-warning p-4 text-sm text-warning-foreground">
          <p className="font-bold mb-1">Atributos obrigatórios pendentes</p>
          <p className="text-xs leading-relaxed">
            Complete no cadastro do produto: {faltantes.join(", ")}. Isso é exigido pela categoria "{nomeCategoria}" para publicar no Mercado Livre.
          </p>
        </div>
      )}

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
              Título do Anúncio <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              maxLength={60}
              className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
            <div className="flex justify-between mt-1">
              <p className="text-xs text-muted-foreground">Máximo 60 caracteres — seja específico para melhorar o posicionamento.</p>
              <span className="text-xs text-muted-foreground flex-shrink-0">{titulo.length}/60</span>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-1.5">Descrição Detalhada</label>
            <textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={4}
              className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all resize-none"
              placeholder="Descrição do anúncio..."
            />
          </div>

          {/* Preço + Qty (produto único) */}
          {selecaoCriacao.tipo === "produto" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1.5">
                  Valor de Venda (R$) <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium pointer-events-none">R$</span>
                  <input
                    type="text"
                    value={preco}
                    onChange={(e) => setPreco(e.target.value)}
                    placeholder="0,00"
                    className="w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                  />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Custo: <span className="font-semibold text-muted-foreground">{fmt(selecaoCriacao.produto.custo_produto)}</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1.5">
                  Quantidade a Anunciar <span className="text-destructive">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={selecaoCriacao.produto.quantidade_produto}
                  value={quantidade}
                  onChange={(e) => setQuantidade(Number(e.target.value))}
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring transition-all"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Estoque disponível: <span className="font-semibold text-muted-foreground">{selecaoCriacao.produto.quantidade_produto}</span> un.
                </p>
              </div>
            </div>
          )}

          {/* Preço + Qty por variação (família) */}
          {selecaoCriacao.tipo === "familia" && (
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-2">Preço e estoque por variação</label>
              <div className="flex flex-col gap-2">
                {selecaoCriacao.familia.produtos.map((p) => (
                  <div key={p.id_produto} className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{p.nome_produto}</p>
                      <p className="text-[11px] text-muted-foreground">SKU: {p.sku_produto}</p>
                    </div>
                    <div className="flex flex-col gap-1 w-28 flex-shrink-0">
                      <label className="text-[10px] font-semibold text-muted-foreground uppercase">Preço (R$)</label>
                      <input
                        type="text"
                        value={itensFamilia[p.id_produto]?.preco ?? ""}
                        onChange={(e) => setItensFamilia((prev) => ({ ...prev, [p.id_produto]: { ...prev[p.id_produto], preco: e.target.value, quantidade: prev[p.id_produto]?.quantidade ?? p.quantidade_produto } }))}
                        placeholder="0,00"
                        className="w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                    <div className="flex flex-col gap-1 w-24 flex-shrink-0">
                      <label className="text-[10px] font-semibold text-muted-foreground uppercase">Estoque ({p.quantidade_produto})</label>
                      <input
                        type="number"
                        min={1}
                        max={p.quantidade_produto}
                        value={itensFamilia[p.id_produto]?.quantidade ?? p.quantidade_produto}
                        onChange={(e) => setItensFamilia((prev) => ({ ...prev, [p.id_produto]: { ...prev[p.id_produto], preco: prev[p.id_produto]?.preco ?? "", quantidade: Number(e.target.value) } }))}
                        className="w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ad type */}
          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-2">
              Tipo de Anúncio <span className="text-destructive">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["classico", "premium"] as const).map((t) => {
                const isChecked = tipoAnuncio === t;
                return (
                  <label
                    key={t}
                    onClick={() => setTipoAnuncio(t)}
                    className={`flex gap-3 p-4 border-2 rounded-xl cursor-pointer ${isChecked ? "border-primary bg-primary/10" : "border-border"}`}
                  >
                    <input type="radio" readOnly checked={isChecked} className="mt-0.5 flex-shrink-0 accent-primary" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground">{t === "classico" ? "Clássico" : "Premium"}</span>
                        {t === "premium" && (
                          <span className="px-1.5 py-0.5 bg-warning text-warning-foreground text-xs font-bold rounded">Recomendado</span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                        Comissão de <strong className="text-foreground/80">{t === "classico" ? "11%" : "16%"}</strong> sobre a venda.{" "}
                        {t === "classico" ? "Posicionamento padrão, ideal para iniciar." : "Melhor posicionamento e visibilidade."}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Imagens */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-foreground/80">
                Imagens <span className="text-destructive">*</span>
              </label>
              <input
                ref={inputImagemRef}
                type="file"
                accept="image/jpeg,image/png"
                multiple
                className="hidden"
                onChange={(e) => adicionarImagens(e.target.files)}
              />
              <button
                type="button"
                disabled={enviandoImagem}
                onClick={() => inputImagemRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline disabled:opacity-50"
              >
                {enviandoImagem ? <ArrowClockwise size={14} className="animate-spin" /> : <UploadSimple size={14} />}
                {enviandoImagem ? "Enviando..." : "Adicionar"}
              </button>
            </div>
            <p className="text-xs text-muted-foreground mb-3">JPG/PNG, até 10MB, mín. 500×500px. A primeira imagem é a capa.</p>

            {imagens.length === 0 ? (
              <div className="flex flex-col items-center gap-2 text-muted-foreground py-8 border border-dashed border-border rounded-lg">
                <Package className="h-5 w-5" />
                <span className="text-sm">Nenhuma imagem. Adicione ao menos uma.</span>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {imagens.map((url, i) => (
                  <div key={url} className={`group relative aspect-square rounded-lg overflow-hidden border ${i === 0 ? "border-primary ring-1 ring-primary" : "border-border"}`}>
                    <img src={url} alt={`Imagem ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                    {i === 0 && (
                      <span className="absolute top-1 left-1 flex items-center gap-1 rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        <Star size={10} weight="fill" /> Capa
                      </span>
                    )}
                    <div className="absolute inset-0 flex flex-col justify-between p-1 opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                      <div className="flex justify-end">
                        <button type="button" onClick={() => removerImagem(i)} title="Remover" className="p-1 rounded bg-card/90 text-destructive hover:bg-card">
                          <Trash size={13} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button type="button" onClick={() => moverImagem(i, -1)} disabled={i === 0} title="Mover para trás" className="p-1 rounded bg-card/90 text-foreground hover:bg-card disabled:opacity-30">
                          <CaretLeft size={13} />
                        </button>
                        {i !== 0 && (
                          <button type="button" onClick={() => definirCapa(i)} title="Definir como capa" className="p-1 rounded bg-card/90 text-primary hover:bg-card">
                            <Star size={13} />
                          </button>
                        )}
                        <button type="button" onClick={() => moverImagem(i, 1)} disabled={i === imagens.length - 1} title="Mover para frente" className="p-1 rounded bg-card/90 text-foreground hover:bg-card disabled:opacity-30">
                          <CaretRight size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button onClick={() => setCurrentStep(1)} className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-card text-muted-foreground border border-border rounded-xl text-sm font-semibold hover:border-foreground/40 transition-all">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 12H5m7 7l-7-7 7-7" />
          </svg>
          Voltar
        </button>
        <button onClick={avancar} className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-[0_4px_14px_rgba(0,166,62,.25)]">
          Revisar Anúncio
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14m-7-7l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Configurar;

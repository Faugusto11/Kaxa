import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowClockwise, Plus, Trash, UploadSimple, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useAnuncioContext } from "@/Context/AdsContext";
import type { GradeAnuncioModel, SituacaoGradeModel } from "@/model/anuncioModel";
import AcrescentarTamanhoTabela from "@/components/Ads/AcrescentarTamanhoTabela";

interface ProdutoDisponivel {
  id_produto: number;
  nome_produto: string;
  sku_produto: string;
  estoque_disponivel: number;
  atributos: { nome_atributo: string; codigo_atributo_ml: string | null; valor: string }[];
}

interface Rascunho {
  preco: number;
  quantidade: number;
  imagens: string[];
  // Linha da tabela de medidas escolhida à mão; vazio = a deduzida pelo tamanho do produto.
  linha: string;
}

const MAX_IMAGEM_BYTES = 10 * 1024 * 1024;
const TIPOS_IMAGEM = ["image/jpeg", "image/png"];

interface Props {
  idAnuncio: string;
  precoSugerido: number;
  // Variações existentes cujas fotos podem ser copiadas (ex.: mesma cor, outro tamanho). A nova
  // começa sem fotos: cada variação é um MLB com galeria própria, e herdar a de um irmão de outra
  // cor publicaria a peça com a foto errada.
  fontesFotos: { rotulo: string; imagens: string[] }[];
  // Tabela de medidas que as variações existentes usam (null = nenhuma, ou categoria sem tabela).
  codigoGradeAnuncio: string | null;
  onFechar: () => void;
  onAdicionado: (avisos: string[]) => void;
}

// Painel para publicar novas variações num anúncio de família: lista os produtos da família que
// ainda não têm anúncio, pede preço, estoque e fotos de cada um e publica um MLB por variação.
const AdicionarVariacao = ({ idAnuncio, precoSugerido, fontesFotos, codigoGradeAnuncio, onFechar, onAdicionado }: Props) => {
  const { enviarImagemAnuncio } = useAnuncioContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [produtos, setProdutos] = useState<ProdutoDisponivel[] | null>(null);
  const [selecionados, setSelecionados] = useState<Record<number, Rascunho>>({});
  const [idUpload, setIdUpload] = useState<number | null>(null);
  const [enviando, setEnviando] = useState<number | null>(null);
  const [publicando, setPublicando] = useState(false);
  // Situação da tabela de medidas para os produtos escolhidos (só em categoria de moda).
  const [situacaoGrade, setSituacaoGrade] = useState<SituacaoGradeModel | null>(null);
  const [gradeEscolhida, setGradeEscolhida] = useState("");
  // Produto para o qual o modal "acrescentar tamanho" está aberto.
  const [acrescentarPara, setAcrescentarPara] = useState<ProdutoDisponivel | null>(null);

  const idsSelecionados = Object.keys(selecionados).sort().join(",");
  useEffect(() => {
    if (!idsSelecionados) return;
    let cancelado = false;
    fetch(`/api/anuncios/grades?ids=${idsSelecionados}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelado) setSituacaoGrade(d as SituacaoGradeModel | null); })
      .catch(() => { if (!cancelado) setSituacaoGrade(null); });
    return () => { cancelado = true; };
  }, [idsSelecionados]);

  const exigeGrade = !!idsSelecionados && situacaoGrade?.exige_grade === true;
  const gradesConta = situacaoGrade?.grades ?? [];

  // Tabela relida depois de acrescentar um tamanho: troca na lista e já escolhe a linha nova no produto.
  function aplicarGradeAtualizada(nova: GradeAnuncioModel, tamanho: string, produto: ProdutoDisponivel) {
    setSituacaoGrade((prev) => prev && {
      ...prev,
      grades: prev.grades.map((g) => (g.codigo_grade_ml === nova.codigo_grade_ml ? nova : g)),
    });
    const linha = nova.linhas.find((l) => (l.tamanho ?? "").trim().toLowerCase() === tamanho.toLowerCase());
    if (linha) atualizar(produto.id_produto, { linha: linha.codigo_linha_grade_ml });
    setAcrescentarPara(null);
  }
  // A família usa uma tabela só: havendo uma nas variações existentes, é ela; senão, a escolhida aqui.
  const codigoGrade = codigoGradeAnuncio ?? (gradeEscolhida || null);
  const grade = gradesConta.find((g) => g.codigo_grade_ml === codigoGrade) ?? null;

  const tamanhoDo = (p: ProdutoDisponivel) => p.atributos.find((a) => a.codigo_atributo_ml === "SIZE")?.valor ?? null;
  const linhaDeduzida = (p: ProdutoDisponivel) => {
    const t = tamanhoDo(p)?.trim().toLowerCase();
    return t ? grade?.linhas.find((l) => (l.tamanho ?? "").trim().toLowerCase() === t)?.codigo_linha_grade_ml ?? "" : "";
  };
  const linhaFinal = (p: ProdutoDisponivel) => selecionados[p.id_produto]?.linha || linhaDeduzida(p);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/anuncios/${idAnuncio}/variacoes-disponiveis`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao buscar produtos.");
        setProdutos(data.produtos as ProdutoDisponivel[]);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao buscar produtos.");
        setProdutos([]);
      }
    })();
  }, [idAnuncio]);

  function alternar(p: ProdutoDisponivel) {
    setSelecionados((prev) => {
      if (prev[p.id_produto]) {
        const resto = { ...prev };
        delete resto[p.id_produto];
        return resto;
      }
      return {
        ...prev,
        [p.id_produto]: { preco: precoSugerido, quantidade: Math.min(p.estoque_disponivel, 1), imagens: [], linha: "" },
      };
    });
  }

  function atualizar(id: number, parcial: Partial<Rascunho>) {
    setSelecionados((prev) => ({ ...prev, [id]: { ...prev[id], ...parcial } }));
  }

  async function enviarImagens(arquivos: FileList | null) {
    if (!arquivos || idUpload === null) return;
    const id = idUpload;
    setEnviando(id);
    try {
      for (const arquivo of Array.from(arquivos)) {
        if (!TIPOS_IMAGEM.includes(arquivo.type)) { toast.error(`"${arquivo.name}": use JPG, JPEG ou PNG.`); continue; }
        if (arquivo.size > MAX_IMAGEM_BYTES) { toast.error(`"${arquivo.name}": máximo 10MB.`); continue; }
        const { url } = await enviarImagemAnuncio(arquivo);
        setSelecionados((prev) => prev[id] ? { ...prev, [id]: { ...prev[id], imagens: [...prev[id].imagens, url] } } : prev);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setEnviando(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function publicar() {
    const ids = Object.keys(selecionados).map(Number);
    if (ids.length === 0) { toast.error("Selecione ao menos um produto."); return; }
    for (const id of ids) {
      const r = selecionados[id];
      const nome = produtos?.find((p) => p.id_produto === id)?.nome_produto ?? "";
      if (!(r.preco > 0)) { toast.error(`${nome}: informe o preço.`); return; }
      if (!(r.quantidade > 0)) { toast.error(`${nome}: informe a quantidade.`); return; }
      if (r.imagens.length === 0) { toast.error(`${nome}: adicione ao menos uma imagem.`); return; }
    }
    if (exigeGrade) {
      if (!codigoGrade) { toast.error("Escolha a tabela de medidas."); return; }
      if (!grade) { toast.error("A tabela de medidas do anúncio não serve para estes produtos (veja o aviso na seção da tabela)."); return; }
      const semLinha = (produtos ?? []).filter((p) => selecionados[p.id_produto] && !linhaFinal(p));
      if (semLinha.length > 0) { toast.error(`Escolha o tamanho na tabela de medidas para: ${semLinha.map((p) => p.nome_produto).join(", ")}.`); return; }
    }

    setPublicando(true);
    const toastId = toast.loading("Publicando variações no Mercado Livre...");
    try {
      const res = await fetch(`/api/anuncios/${idAnuncio}/variacoes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: ids.map((id) => ({
            id_produto: id,
            valor_venda_anuncio_item: Number(selecionados[id].preco),
            quantidade_anuncio_item: Number(selecionados[id].quantidade),
            imagens: selecionados[id].imagens.map((url, ordem) => ({ url_imagem: url, ordem_exibicao_imagem: ordem })),
            codigo_linha_grade_ml: exigeGrade ? linhaFinal(produtos!.find((p) => p.id_produto === id)!) || null : null,
          })),
          codigo_grade_ml: exigeGrade && !codigoGradeAnuncio ? codigoGrade : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao adicionar variações.");
      if (data.homologacao) {
        toast.success(data.message, { id: toastId, duration: 8000 });
        return;
      }
      toast.success("Variações adicionadas.", { id: toastId });
      onAdicionado((data.avisos as string[]) ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar variações.", { id: toastId });
    } finally {
      setPublicando(false);
    }
  }

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 mb-4">
      <input ref={inputRef} type="file" accept="image/jpeg,image/png" multiple className="hidden" onChange={(e) => enviarImagens(e.target.files)} />

      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">Adicionar variações</h3>
          <p className="text-[11px] text-muted-foreground">Produtos da mesma família que ainda não têm anúncio. Cada um vira uma variação publicada no Mercado Livre.</p>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onFechar} disabled={publicando} title="Fechar"><X size={16} /></Button>
      </div>

      {produtos === null ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-4"><ArrowClockwise className="animate-spin" size={14} /> Buscando produtos...</div>
      ) : produtos.length === 0 ? (
        <p className="text-xs text-muted-foreground py-3">
          Nenhum produto disponível. Cadastre o novo produto, vincule-o à família em "Famílias" e volte aqui.
        </p>
      ) : (
        <div className="space-y-2">
          {produtos.map((p) => {
            const r = selecionados[p.id_produto];
            const semEstoque = p.estoque_disponivel <= 0;
            return (
              <div key={p.id_produto} className={`rounded-lg border bg-card p-3 ${r ? "border-primary" : "border-border"} ${semEstoque ? "opacity-50" : ""}`}>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" className="mt-1" checked={!!r} disabled={semEstoque || publicando} onChange={() => alternar(p)} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-foreground truncate">{p.nome_produto}</span>
                    <span className="block text-[10px] text-muted-foreground font-mono">
                      {p.sku_produto} · estoque disponível: {p.estoque_disponivel}
                      {p.atributos.length > 0 && ` · ${p.atributos.map((a) => `${a.nome_atributo}: ${a.valor}`).join(" · ")}`}
                    </span>
                  </span>
                </label>

                {r && (
                  <div className="mt-3 space-y-3">
                    <div className="flex gap-3">
                      <div className="flex flex-col gap-1 flex-1">
                        <label className="text-[10px] font-semibold text-muted-foreground uppercase">Preço (R$)</label>
                        <input type="number" min={0} step="0.01" value={r.preco} onChange={(e) => atualizar(p.id_produto, { preco: Number(e.target.value) })}
                          className="w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring" />
                      </div>
                      <div className="flex flex-col gap-1 flex-1">
                        <label className="text-[10px] font-semibold text-muted-foreground uppercase">Estoque (máx. {p.estoque_disponivel})</label>
                        <input type="number" min={1} max={p.estoque_disponivel} step="1" value={r.quantidade} onChange={(e) => atualizar(p.id_produto, { quantidade: Number(e.target.value) })}
                          className="w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring" />
                      </div>
                    </div>
                    {exigeGrade && grade && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-semibold text-muted-foreground uppercase">
                          Tamanho na tabela de medidas{tamanhoDo(p) ? ` (produto: ${tamanhoDo(p)})` : ""}
                        </label>
                        <select
                          value={linhaFinal(p)}
                          onChange={(e) => atualizar(p.id_produto, { linha: e.target.value })}
                          className={`w-full border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring ${linhaFinal(p) ? "border-border" : "border-amber-400"}`}
                        >
                          <option value="">Escolha o tamanho...</option>
                          {grade.linhas.map((l) => (
                            <option key={l.codigo_linha_grade_ml} value={l.codigo_linha_grade_ml}>
                              {l.tamanho ?? l.codigo_linha_grade_ml}{l.descricao ? ` — ${l.descricao}` : ""}
                            </option>
                          ))}
                        </select>
                        {!linhaDeduzida(p) && (
                          <p className="text-[10px] text-amber-700">
                            {tamanhoDo(p)
                              ? `A tabela não tem o tamanho "${tamanhoDo(p)}". Escolha a linha equivalente ou acrescente o tamanho.`
                              : "O produto não tem Tamanho preenchido — escolha a linha à mão ou acrescente o tamanho."}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => setAcrescentarPara(p)}
                          className="self-start text-[11px] font-semibold text-primary hover:underline"
                        >
                          + Acrescentar tamanho à tabela
                        </button>
                      </div>
                    )}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[10px] font-semibold text-muted-foreground uppercase">Imagens (a primeira é a capa)</label>
                        <Button variant="outline" size="sm" className="h-6 px-2 gap-1 text-[11px]" disabled={enviando === p.id_produto}
                          onClick={() => { setIdUpload(p.id_produto); inputRef.current?.click(); }}>
                          {enviando === p.id_produto ? <ArrowClockwise size={12} className="animate-spin" /> : <UploadSimple size={12} />} Adicionar
                        </Button>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
                        {r.imagens.map((url, i) => (
                          <div key={url + i} className="group relative aspect-square rounded-lg overflow-hidden border border-border">
                            <img src={url} alt="" className="h-full w-full object-cover" />
                            <button type="button" title="Remover" onClick={() => atualizar(p.id_produto, { imagens: r.imagens.filter((_, k) => k !== i) })}
                              className="absolute top-0.5 right-0.5 p-1 rounded bg-card/90 text-destructive opacity-0 group-hover:opacity-100"><Trash size={11} /></button>
                          </div>
                        ))}
                      </div>
                      {r.imagens.length === 0 && (
                        <p className="text-[10px] text-muted-foreground">Sem fotos — envie as desta variação ou copie de outra abaixo.</p>
                      )}
                      {fontesFotos.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            const fonte = fontesFotos[Number(e.target.value)];
                            if (fonte) atualizar(p.id_produto, { imagens: [...fonte.imagens] });
                          }}
                          className="mt-2 w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-muted focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="">Copiar fotos de outra variação...</option>
                          {fontesFotos.map((f, i) => (
                            <option key={i} value={i}>{f.rotulo} ({f.imagens.length} foto{f.imagens.length === 1 ? "" : "s"})</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {exigeGrade && (
        <div className="mt-3 rounded-lg border border-border bg-card p-3">
          <p className="text-xs font-bold text-foreground">Tabela de medidas</p>
          {(situacaoGrade?.filtros_faltando.length ?? 0) > 0 ? (
            <p className="text-[11px] text-amber-700 mt-1">
              Preencha {situacaoGrade?.filtros_faltando.join(" e ")} no cadastro dos produtos para o Mercado Livre encontrar as tabelas.
            </p>
          ) : codigoGradeAnuncio ? (
            grade ? (
              <p className="text-[11px] text-muted-foreground mt-1">
                As variações deste anúncio usam <strong>{grade.nome_grade}</strong> — a nova entra na mesma tabela.
                Tamanhos: {grade.linhas.map((l) => l.tamanho).filter(Boolean).join(", ")}.
              </p>
            ) : (
              <p className="text-[11px] text-amber-700 mt-1">
                A tabela do anúncio ({codigoGradeAnuncio}) não aparece entre as da conta para estes produtos — confira se o
                Gênero e a Marca deles batem com os das variações existentes.
              </p>
            )
          ) : (
            <>
              <p className="text-[11px] text-muted-foreground mt-1">
                As variações existentes não têm tabela registrada. Escolha a tabela para as novas:
              </p>
              {gradesConta.length === 0 ? (
                <p className="text-[11px] text-amber-700 mt-1">
                  A conta não tem tabela para estes produtos. Crie uma em Anúncios › Tabelas de medidas.
                </p>
              ) : (
                <select
                  value={gradeEscolhida}
                  onChange={(e) => setGradeEscolhida(e.target.value)}
                  className="mt-1 w-full border border-border rounded-lg px-2 py-1.5 text-sm bg-muted focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">Escolha a tabela...</option>
                  {gradesConta.map((g) => (
                    <option key={g.codigo_grade_ml} value={g.codigo_grade_ml}>{g.nome_grade}</option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>
      )}

      {acrescentarPara && grade && (
        <AcrescentarTamanhoTabela
          aberto
          codigoGrade={grade.codigo_grade_ml}
          nomeGrade={grade.nome_grade}
          idsProdutos={[acrescentarPara.id_produto]}
          tamanhoInicial={tamanhoDo(acrescentarPara) ?? ""}
          onFechar={() => setAcrescentarPara(null)}
          onAcrescentado={(nova, tamanho) => aplicarGradeAtualizada(nova, tamanho, acrescentarPara)}
        />
      )}

      <div className="flex justify-end gap-2 mt-3">
        <Button variant="outline" onClick={onFechar} disabled={publicando}>Cancelar</Button>
        <Button onClick={publicar} disabled={publicando || Object.keys(selecionados).length === 0} className="gap-2">
          <Plus size={14} /> {publicando ? "Publicando..." : `Publicar ${Object.keys(selecionados).length || ""} variação(ões)`}
        </Button>
      </div>
    </div>
  );
};

export default AdicionarVariacao;

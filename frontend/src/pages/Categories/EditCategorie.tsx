import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AtributoInput, AtributoModel, UnidadeModel } from "@/model/categoriaModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { CLASSE_CAMPO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import BotaoVoltar from "@/components/BotaoVoltar";
import { useVoltar } from "@/lib/useVoltar";
import { useConfirmar } from "@/Context/ConfirmacaoContext";
import CategoriaMLCombobox from "@/components/Categories/CategoriaMLCombobox";
import LinhaAtributo, {
  CabecalhoSecaoAtributos,
  agruparAtributos,
} from "@/components/Categories/LinhaAtributo";
import {
  ESTADO_ABERTO_PADRAO_SECOES,
  type AtributoRow,
  type SecaoAtributo,
} from "@/components/Categories/LinhaAtributo";

// Atributo como a API devolve na categoria.
type AtributoDaCategoria = AtributoModel & {
  permite_variacao_categoria_atributo?: boolean | number;
  variante_categoria_atributo?: boolean | number;
};

const EditCategorie = () => {
  const confirmar = useConfirmar();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const voltar = useVoltar("/categorias");
  const { editarCategoria } = useCategorieContext();
  const { setDirty } = useUnsavedChanges();

  const [nomeCategoria, setNomeCategoria] = useState("");
  const [codigoCategoriaML, setCodigoCategoriaML] = useState<string | null>(null);
  const [nomeCategoriaML, setNomeCategoriaML] = useState("");
  const [caminhoCategoriaML, setCaminhoCategoriaML] = useState<string | null>(null);
  const [atributos, setAtributos] = useState<AtributoRow[]>([]);
  const [atributosDisponiveis, setAtributosDisponiveis] = useState<AtributoModel[]>([]);
  const [unidades, setUnidades] = useState<UnidadeModel[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [opcaoInputs, setOpcaoInputs] = useState<Record<number, string>>({});
  const [colapsados, setColapsados] = useState<Record<number, boolean>>({});
  const [secoesAbertas, setSecoesAbertas] = useState<Record<SecaoAtributo["id"], boolean>>(ESTADO_ABERTO_PADRAO_SECOES);

  useEffect(() => {
    async function carregar() {
      try {
        const [catRes, attrRes, unidRes] = await Promise.all([
          fetch(`/api/categorias/${id}`, { credentials: "include" }),
          fetch("/api/atributos/", { credentials: "include" }),
          fetch("/api/atributos/unidades", { credentials: "include" }),
        ]);
        const [catData, attrData, unidData] = await Promise.all([catRes.json(), attrRes.json(), unidRes.json()]);

        if (!catRes.ok) { toast.error(catData.error || "Categoria não encontrada."); navigate("/categorias", { replace: true }); return; }

        setNomeCategoria(catData.categoria.nome_categoria);
        const codigoMl = catData.categoria.codigo_categoria_ml ?? null;
        setCodigoCategoriaML(codigoMl);
        if (codigoMl) {
          fetch(`/api/categorias/buscar-ml?id=${encodeURIComponent(codigoMl)}`, { credentials: "include" })
            .then((r) => r.json())
            .then((d) => {
              if (d.resultado?.category_name) setNomeCategoriaML(d.resultado.category_name);
              // Caminho que a árvore em memória devolve junto; a árvore pode não ter
              // carregado ainda — nesse caso o cartão mostra só o nome.
              setCaminhoCategoriaML(d.resultado?.caminho ?? null);
            })
            .catch(() => { /* mantém só o código se a busca falhar */ });
        }
        setAtributos(
          ((catData.atributos ?? []) as AtributoDaCategoria[]).map((a, i) => ({
            rowId: i,
            id_atributo: a.id_atributo,
            nome_atributo: a.nome_atributo,
            id_unidade: a.id_unidade ?? null,
            nome_unidade: a.nome_unidade ?? "",
            codigo_atributo_ml: a.codigo_atributo_ml ?? null,
            value_type_ml: a.value_type_ml ?? null,
            permite_variacao: !!a.permite_variacao_categoria_atributo,
            variante: !!a.variante_categoria_atributo,
            obrigatorio: !!a.obrigatorio_categoria_atributo,
            opcoes: (a.opcoes ?? []).map((o, j) => ({ rowId: j, valor: o.valor_atributo_opcao })),
          })),
        );
        setAtributosDisponiveis(attrData.atributos ?? []);
        setUnidades(unidData.unidades ?? []);
      } catch {
        toast.error("Erro ao carregar categoria.");
        navigate("/categorias", { replace: true });
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [id]);

  useEffect(() => {
    return () => setDirty(false);
  }, [setDirty]);

  function addAtributoRow() {
    setDirty(true);
    const rowId = Date.now();
    setAtributos((prev) => [...prev, { rowId, id_atributo: null, nome_atributo: "", id_unidade: null, nome_unidade: "", codigo_atributo_ml: null, value_type_ml: null, permite_variacao: false, variante: false, obrigatorio: false, opcoes: [] }]);
    setColapsados((prev) => ({ ...prev, [rowId]: false }));
    setSecoesAbertas((prev) => ({ ...prev, outros: true }));
  }

  function addOpcao(rowId: number) {
    const valor = (opcaoInputs[rowId] ?? "").trim();
    if (!valor) return;
    setAtributos((prev) =>
      prev.map((a) =>
        a.rowId === rowId ? { ...a, opcoes: [...a.opcoes, { rowId: Date.now(), valor }] } : a,
      ),
    );
    setOpcaoInputs((prev) => ({ ...prev, [rowId]: "" }));
  }

  function removeOpcao(rowId: number, opcaoRowId: number) {
    setDirty(true);
    setAtributos((prev) =>
      prev.map((a) =>
        a.rowId === rowId ? { ...a, opcoes: a.opcoes.filter((o) => o.rowId !== opcaoRowId) } : a,
      ),
    );
  }

  async function removeAtributoRow(rowId: number) {
    const row = atributos.find((a) => a.rowId === rowId);
    // Ao salvar, o backend apaga os valores desse atributo nos produtos da categoria (DEF-20/23).
    if (row?.id_atributo) {
      const remover = await confirmar({
        titulo: `Remover "${row.nome_atributo}"`,
        mensagem: "Ao salvar, os produtos desta categoria perdem esse valor.",
        rotuloConfirmar: "Remover",
        destrutivo: true,
      });
      if (!remover) return;
    }
    setDirty(true);
    setAtributos((prev) => prev.filter((a) => a.rowId !== rowId));
  }

  function updateAtributoField<K extends keyof AtributoRow>(rowId: number, field: K, val: AtributoRow[K]) {
    setAtributos((prev) => prev.map((a) => (a.rowId === rowId ? { ...a, [field]: val } : a)));
  }

  function updateAtributoNome(rowId: number, val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null; nome_unidade: string | null }) {
    setAtributos((prev) =>
      prev.map((a) => {
        if (a.rowId !== rowId) return a;
        const atributoCompleto = val.id_atributo
          ? atributosDisponiveis.find((x) => x.id_atributo === val.id_atributo)
          : null;
        return {
          ...a,
          id_atributo: val.id_atributo,
          nome_atributo: val.nome_atributo,
          id_unidade: val.id_unidade ?? a.id_unidade,
          nome_unidade: val.nome_unidade ?? a.nome_unidade,
          codigo_atributo_ml: atributoCompleto?.codigo_atributo_ml ?? (val.id_atributo ? a.codigo_atributo_ml : null),
          value_type_ml: atributoCompleto?.value_type_ml ?? (val.id_atributo ? a.value_type_ml : null),
          ...(atributoCompleto?.opcoes?.length
            ? { opcoes: atributoCompleto.opcoes.map((o, i) => ({ rowId: i, valor: o.valor_atributo_opcao })) }
            : {}),
        };
      }),
    );
  }

  function alternarAtributo(rowId: number) {
    setColapsados((prev) => ({ ...prev, [rowId]: !(prev[rowId] ?? true) }));
  }

  function alternarSecao(id: SecaoAtributo["id"]) {
    setSecoesAbertas((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function alternarTodosAtributos() {
    setDirty(true);
    const todosRecolhidos = atributos.every((a) => colapsados[a.rowId] ?? true);
    setColapsados(Object.fromEntries(atributos.map((a) => [a.rowId, !todosRecolhidos])));
  }

  // Chamado ao escolher uma categoria no combobox de ML: já traz os atributos obrigatórios/de
  // variação (Cor, Tamanho etc) direto pro formulário, sem precisar de um passo manual depois.
  async function importarAtributosDaCategoriaML(codigoCategoriaMl: string) {
    try {
      const res = await fetch(`/api/categorias/atributos-ml?id=${encodeURIComponent(codigoCategoriaMl)}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao buscar atributos da categoria no Mercado Livre.");
        return;
      }

      const atributosML: { nome_atributo: string; codigo_atributo_ml: string; value_type: string; obrigatorio: boolean; permite_variacao: boolean; variante: boolean; opcoes: string[]; unidade_ml: string | null }[] = data.atributos ?? [];
      if (atributosML.length === 0) return;

      setAtributos((prev) => {
        const atualizados = [...prev];
        atributosML.forEach((a, i) => {
          const idxExistente = atualizados.findIndex((row) => row.nome_atributo.trim().toLowerCase() === a.nome_atributo.trim().toLowerCase());
          const local = atributosDisponiveis.find((x) => x.nome_atributo.toLowerCase() === a.nome_atributo.toLowerCase());
          const linha: AtributoRow = {
            rowId: idxExistente >= 0 ? atualizados[idxExistente].rowId : Date.now() + i,
            id_atributo: local?.id_atributo ?? null,
            nome_atributo: a.nome_atributo,
            // Unidade padrão do ML tem prioridade (ex.: UNIT_VOLUME exige "mL", não número livre).
            id_unidade: a.unidade_ml ? null : local?.id_unidade ?? null,
            nome_unidade: a.unidade_ml ?? local?.nome_unidade ?? "",
            codigo_atributo_ml: a.codigo_atributo_ml,
            value_type_ml: a.value_type,
            // "variante" nunca vem marcado do ML — preserva o que já foi escolhido manualmente
            // se o usuário reimportar (ex: trocar a categoria vinculada e importar de novo).
            permite_variacao: a.permite_variacao,
            // "variante" nunca vem marcado do ML, mas só continua marcado onde o ML aceita variar:
            // um atributo que deixou de aceitar publicaria os itens soltos, sem virar família.
            variante: a.permite_variacao && (idxExistente >= 0 ? atualizados[idxExistente].variante : a.variante),
            obrigatorio: a.obrigatorio,
            opcoes: a.opcoes.map((valor, j) => ({ rowId: j, valor })),
          };
          if (idxExistente >= 0) atualizados[idxExistente] = linha;
          else atualizados.push(linha);
        });
        return atualizados;
      });

      toast.success(`${atributosML.length} atributo(s) do Mercado Livre adicionados ao formulário.`);
    } catch {
      toast.error("Erro ao buscar atributos da categoria no Mercado Livre.");
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeCategoria.trim()) { toast.error("Informe o nome da categoria."); return; }
    if (atributos.some((a) => !a.nome_atributo.trim())) { toast.error("Preencha o nome de todos os atributos ou remova os vazios."); return; }

    setSalvando(true);
    try {
      const payload: AtributoInput[] = atributos.map((a) => ({
        nome_atributo: a.nome_atributo.trim(),
        id_atributo: a.id_atributo,
        id_unidade: a.id_unidade,
        nome_unidade: a.nome_unidade || null,
        codigo_atributo_ml: a.codigo_atributo_ml,
        value_type_ml: a.value_type_ml,
        permite_variacao: a.permite_variacao,
        variante: a.variante,
        obrigatorio: a.obrigatorio,
        opcoes: a.opcoes.map((o) => ({ valor: o.valor })),
      }));
      await editarCategoria(Number(id), nomeCategoria.trim(), payload, codigoCategoriaML);
      toast.success("Categoria atualizada com sucesso!");
      setDirty(false);
      voltar({ semConfirmar: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar categoria.");
    } finally {
      setSalvando(false);
    }
  };


  if (carregando) {
    return (
      <div className={cn(CLASSE_PAGINA, "flex items-center justify-center h-40")}>
        <div className="h-7 w-7 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen">
      <div className={CLASSE_PAGINA}>
        <header className="mb-8 flex items-center gap-4">
          <BotaoVoltar rotaReserva="/categorias" />
        </header>

        <form onSubmit={handleSubmit} className="space-y-6" onChangeCapture={() => setDirty(true)}>
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col gap-2 border-b border-border">
              <div className="text-base font-bold text-foreground">Informações da Categoria</div>
              <div className="text-sm text-muted-foreground">Altere o nome da categoria.</div>
            </div>
            <div className="px-4 sm:px-6 py-5 space-y-4">
              {/* A categoria ML vem antes do nome (mesma ordem da criação); na edição o nome não é preenchido de novo. */}
              <div className="space-y-1.5 max-w-md">
                <Label className={CLASSE_ROTULO}>
                  Categoria no Mercado Livre
                </Label>
                <CategoriaMLCombobox
                  value={{ codigo: codigoCategoriaML, nome: nomeCategoriaML, caminho: caminhoCategoriaML }}
                  onChange={(val) => {
                    setDirty(true);
                    setCodigoCategoriaML(val.codigo);
                    setNomeCategoriaML(val.nome);
                    setCaminhoCategoriaML(val.caminho ?? null);
                    if (val.codigo) importarAtributosDaCategoriaML(val.codigo);
                  }}
                  inputClassName={CLASSE_CAMPO}
                />
                <p className="text-[11px] text-muted-foreground">
                  Confira o caminho: ele define onde o anúncio aparece no Mercado Livre.
                </p>
              </div>
              <div className="space-y-1.5 max-w-md">
                <Label className={CLASSE_ROTULO}>
                  Nome da Categoria <span className="text-destructive">*</span>
                </Label>
                <input className={CLASSE_CAMPO} placeholder="Ex: Calçados, Cosméticos" value={nomeCategoria} onChange={(e) => setNomeCategoria(e.target.value)} required />
              </div>
            </div>
          </div>

          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
              <div>
                <div className="text-base font-bold text-foreground">Atributos</div>
                <div className="text-sm text-muted-foreground mt-0.5">Atributos removidos perdem o vínculo com a categoria.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 *:flex-1 sm:*:flex-none">
                {atributos.length > 0 && (
                  <Button type="button" variant="outline" onClick={alternarTodosAtributos}>
                    {atributos.every((a) => colapsados[a.rowId] ?? true) ? "Expandir todos" : "Recolher todos"}
                  </Button>
                )}
                <Button type="button" onClick={addAtributoRow} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2">
                  <Plus size={18} />
                  Adicionar Atributo
                </Button>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-5 space-y-4">
              {atributos.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhum atributo vinculado.</p>
              )}
              {agruparAtributos(atributos).map((secao) => (
                <div key={secao.id} className="space-y-2">
                  <CabecalhoSecaoAtributos
                    titulo={secao.titulo}
                    contagem={secao.atributos.length}
                    aberta={secoesAbertas[secao.id]}
                    onAlternar={() => alternarSecao(secao.id)}
                  />
                  {secoesAbertas[secao.id] && (
                    <div className="space-y-3">
                      {secao.atributos.map((row) => (
                        <LinhaAtributo
                          key={row.rowId}
                          indice={atributos.indexOf(row)}
                          atributo={row}
                          colapsado={colapsados[row.rowId] ?? true}
                          atributosDisponiveis={atributosDisponiveis}
                          unidades={unidades}
                          valorNovaOpcao={opcaoInputs[row.rowId] ?? ""}
                          classeCampo={CLASSE_CAMPO}
                          onAlternarColapsado={() => alternarAtributo(row.rowId)}
                          onEscolherNome={(val) => { setDirty(true); updateAtributoNome(row.rowId, val); }}
                          onMudarCampo={(campo, valor) => { setDirty(true); updateAtributoField(row.rowId, campo, valor); }}
                          onEscolherUnidade={(u) => {
                            setDirty(true);
                            setAtributos((prev) =>
                              prev.map((a) => a.rowId === row.rowId ? { ...a, id_unidade: u.id_unidade, nome_unidade: u.nome_unidade } : a)
                            );
                          }}
                          onRemover={() => removeAtributoRow(row.rowId)}
                          onAdicionarOpcao={() => addOpcao(row.rowId)}
                          onRemoverOpcao={(opcaoRowId) => removeOpcao(row.rowId, opcaoRowId)}
                          onMudarNovaOpcao={(valor) => setOpcaoInputs((prev) => ({ ...prev, [row.rowId]: valor }))}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted flex flex-col sm:flex-row sm:items-center justify-end gap-3 *:w-full sm:*:w-auto">
              <Button type="submit" disabled={salvando} className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 disabled:opacity-60">
                {salvando ? "Salvando..." : "Salvar Alterações"}
              </Button>
              <Button type="button" variant="outline" onClick={() => voltar({ semConfirmar: true })} disabled={salvando}>
                Cancelar
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditCategorie;

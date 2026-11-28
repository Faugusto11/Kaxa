import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AtributoInput, AtributoModel, UnidadeModel } from "@/model/categoriaModel";
import { CLASSE_PAGINA } from "@/lib/layout";
import { CLASSE_CAMPO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import BotaoVoltar from "@/components/BotaoVoltar";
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

const CreateCategorie = () => {
  const navigate = useNavigate();
  const { adicionarCategoria } = useCategorieContext();
  const { setDirty } = useUnsavedChanges();

  const [nomeCategoria, setNomeCategoria] = useState("");
  const [codigoCategoriaML, setCodigoCategoriaML] = useState<string | null>(null);
  const [nomeCategoriaML, setNomeCategoriaML] = useState("");
  const [caminhoCategoriaML, setCaminhoCategoriaML] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [atributos, setAtributos] = useState<AtributoRow[]>([]);
  const [atributosDisponiveis, setAtributosDisponiveis] = useState<AtributoModel[]>([]);
  const [unidades, setUnidades] = useState<UnidadeModel[]>([]);
  const [opcaoInputs, setOpcaoInputs] = useState<Record<number, string>>({});
  // Estado aberto/recolhido aqui na tela (e não na linha): sobrevive quando a lista se reorganiza.
  // Novas linhas sem chave no registro caem recolhidas; o que entra por "Adicionar Atributo" é
  // marcado aberto na hora.
  const [colapsados, setColapsados] = useState<Record<number, boolean>>({});
  const [secoesAbertas, setSecoesAbertas] = useState<Record<SecaoAtributo["id"], boolean>>(ESTADO_ABERTO_PADRAO_SECOES);

  useEffect(() => {
    fetch("/api/atributos/", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAtributosDisponiveis(d.atributos ?? []));

    fetch("/api/atributos/unidades", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setUnidades(d.unidades ?? []));
  }, []);

  useEffect(() => {
    return () => setDirty(false);
  }, [setDirty]);

  function addAtributoRow() {
    setDirty(true);
    const rowId = Date.now();
    setAtributos((prev) => [
      ...prev,
      { rowId, id_atributo: null, nome_atributo: "", id_unidade: null, nome_unidade: "", codigo_atributo_ml: null, value_type_ml: null, permite_variacao: false, variante: false, obrigatorio: false, opcoes: [] },
    ]);
    // Atributo recém-criado entra aberto, dentro de "Criados aqui", pronto pra digitar.
    setColapsados((prev) => ({ ...prev, [rowId]: false }));
    setSecoesAbertas((prev) => ({ ...prev, locais: true }));
  }

  function addOpcao(rowId: number) {
    const valor = (opcaoInputs[rowId] ?? "").trim();
    if (!valor) return;
    setAtributos((prev) =>
      prev.map((a) =>
        a.rowId === rowId
          ? { ...a, opcoes: [...a.opcoes, { rowId: Date.now(), valor }] }
          : a,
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

  function removeAtributoRow(rowId: number) {
    setDirty(true);
    setAtributos((prev) => prev.filter((a) => a.rowId !== rowId));
  }

  function updateAtributoField<K extends keyof AtributoRow>(
    rowId: number,
    field: K,
    val: AtributoRow[K],
  ) {
    setAtributos((prev) =>
      prev.map((a) => (a.rowId === rowId ? { ...a, [field]: val } : a)),
    );
  }

  function updateAtributoNome(
    rowId: number,
    val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null; nome_unidade: string | null },
  ) {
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
  // Guarda a última categoria pedida: se o usuário trocar rápido, uma resposta atrasada da
  // categoria anterior não pode repor os atributos dela no formulário.
  const ultimaCategoriaImportadaRef = useRef<string | null>(null);

  async function importarAtributosDaCategoriaML(codigoCategoriaMl: string) {
    ultimaCategoriaImportadaRef.current = codigoCategoriaMl;
    try {
      const res = await fetch(`/api/categorias/atributos-ml?id=${encodeURIComponent(codigoCategoriaMl)}`, { credentials: "include" });
      const data = await res.json();
      if (ultimaCategoriaImportadaRef.current !== codigoCategoriaMl) return;
      if (!res.ok) {
        toast.error(data.error || "Erro ao buscar atributos da categoria no Mercado Livre.");
        return;
      }

      const atributosML: { nome_atributo: string; codigo_atributo_ml: string; value_type: string; obrigatorio: boolean; permite_variacao: boolean; variante: boolean; opcoes: string[]; unidade_ml: string | null }[] = data.atributos ?? [];

      setAtributos((prev) => {
        // Trocou de categoria (ex.: Calça → Perfume): os atributos importados da categoria
        // anterior saem do formulário. Só ficam os locais (criados à mão) e os que a nova
        // categoria também tem, que são sobrescritos logo abaixo.
        const codigosNovos = new Set(atributosML.map((a) => a.codigo_atributo_ml));
        const atualizados = prev.filter((row) => !row.codigo_atributo_ml || codigosNovos.has(row.codigo_atributo_ml));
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

      if (atributosML.length > 0) {
        toast.success(`${atributosML.length} atributo(s) do Mercado Livre adicionados ao formulário.`);
      }
    } catch {
      toast.error("Erro ao buscar atributos da categoria no Mercado Livre.");
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nomeCategoria.trim()) {
      toast.error("Informe o nome da categoria.");
      return;
    }

    const atributosInvalidos = atributos.filter((a) => !a.nome_atributo.trim());
    if (atributosInvalidos.length > 0) {
      toast.error("Preencha o nome de todos os atributos ou remova os vazios.");
      return;
    }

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

      await adicionarCategoria(nomeCategoria.trim(), payload, codigoCategoriaML);
      toast.success("Categoria cadastrada com sucesso!");
      setDirty(false);
      navigate("/categorias");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao cadastrar categoria.");
    } finally {
      setSalvando(false);
    }
  };


  return (
    <div className="bg-background min-h-screen">
      <div className={CLASSE_PAGINA}>
        <header className="mb-8 flex items-center gap-4">
          <BotaoVoltar rotaReserva="/categorias" />
        </header>

        <form onSubmit={handleSubmit} className="space-y-6" onChangeCapture={() => setDirty(true)}>
          {/* Informações */}
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col gap-2 border-b border-border">
              <div className="text-base font-bold text-foreground">Informações da Categoria</div>
              <div className="text-sm text-muted-foreground">Defina o nome para identificação interna.</div>
            </div>
            <div className="px-4 sm:px-6 py-5 space-y-4">
              {/* A categoria ML vem antes: o nome local pode ser sugerido a partir dela. */}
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
                    // Só sugere o nome local quando o campo está vazio: nunca sobrescreve nome digitado.
                    if (val.codigo) {
                      if (!nomeCategoria.trim()) setNomeCategoria(val.nome);
                      importarAtributosDaCategoriaML(val.codigo);
                    }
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
                <input
                  className={CLASSE_CAMPO}
                  placeholder="Ex: Calçados, Cosméticos, Eletrônicos"
                  value={nomeCategoria}
                  onChange={(e) => setNomeCategoria(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Atributos */}
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
              <div>
                <div className="text-base font-bold text-foreground">Atributos</div>
                <div className="text-sm text-muted-foreground mt-0.5">
                  Características dos produtos desta categoria. Atributos novos são criados automaticamente.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 *:flex-1 sm:*:flex-none">
                {atributos.length > 0 && (
                  <Button type="button" variant="outline" onClick={alternarTodosAtributos}>
                    {atributos.every((a) => colapsados[a.rowId] ?? true) ? "Expandir todos" : "Recolher todos"}
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={addAtributoRow}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
                >
                  <Plus size={18} />
                  Adicionar Atributo
                </Button>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-5 space-y-4">
              {atributos.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhum atributo adicionado. A categoria pode ser criada sem atributos.
                </p>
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
              <Button
                type="submit"
                disabled={salvando}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 disabled:opacity-60"
              >
                {salvando ? "Cadastrando..." : "Cadastrar Categoria"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/categorias")}
                disabled={salvando}
              >
                Cancelar
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateCategorie;

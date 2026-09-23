import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Plus, ArrowLeft, Trash, Check, X, MagnifyingGlass } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AtributoInput, AtributoModel, CategoriaMLModel, UnidadeModel } from "@/model/categoriaModel";

/* ── tipos locais ── */
type AtributoRow = {
  rowId: number;
  id_atributo: number | null;
  nome_atributo: string;
  id_unidade: number | null;
  nome_unidade: string;
  codigo_atributo_ml: string | null;
  permite_variacao: boolean;
  variante: boolean;
  obrigatorio: boolean;
  opcoes: { rowId: number; valor: string }[];
};

/* ── combobox de atributos ── */
interface AtributoComboboxProps {
  value: { id_atributo: number | null; nome_atributo: string };
  atributosDisponiveis: AtributoModel[];
  onChange: (val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null; nome_unidade: string | null }) => void;
  inputClassName?: string;
}

function AtributoCombobox({ value, atributosDisponiveis, onChange, inputClassName }: AtributoComboboxProps) {
  const [query, setQuery] = useState(value.nome_atributo);
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value.nome_atributo);
  }, [value.nome_atributo]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        if (query.trim() && query !== value.nome_atributo) {
          setQuery(value.nome_atributo);
        }
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [query, value.nome_atributo]);

  function updateDropdownPosition() {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const DROPDOWN_H = 122;
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < DROPDOWN_H + 8) {
        setDropdownStyle({ position: "fixed", bottom: window.innerHeight - rect.top + 4, left: rect.left, width: rect.width, zIndex: 9999 });
      } else {
        setDropdownStyle({ position: "fixed", top: rect.bottom + 4, left: rect.left, width: rect.width, zIndex: 9999 });
      }
    }
  }

  const normalizado = query.trim().toLowerCase();
  const filtrados = atributosDisponiveis.filter((a) =>
    a.nome_atributo.toLowerCase().includes(normalizado),
  );
  const matchExato = atributosDisponiveis.find(
    (a) => a.nome_atributo.toLowerCase() === normalizado,
  );
  const mostrarCriar = query.trim() !== "" && !matchExato;

  function selecionar(a: AtributoModel) {
    setQuery(a.nome_atributo);
    setOpen(false);
    onChange({ id_atributo: a.id_atributo, nome_atributo: a.nome_atributo, id_unidade: a.id_unidade, nome_unidade: a.nome_unidade });
  }

  function criarNovo() {
    const nome = query.trim();
    setOpen(false);
    onChange({ id_atributo: null, nome_atributo: nome, id_unidade: null, nome_unidade: null });
  }

  const dropdown = open && (filtrados.length > 0 || mostrarCriar) && (
    <div
      style={dropdownStyle}
      className="bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-[122px] overflow-y-auto"
    >
      {filtrados.map((a) => (
        <button
          key={a.id_atributo}
          type="button"
          className="w-full text-left px-3 py-2.5 text-sm hover:border-ring/60 flex items-center justify-between gap-2"
          onMouseDown={(e) => { e.preventDefault(); selecionar(a); }}
        >
          <span className="font-medium text-foreground">{a.nome_atributo}</span>
          <div className="flex items-center gap-2">
            {a.nome_unidade && (
              <span className="text-[11px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono">
                {a.nome_unidade}
              </span>
            )}
            {value.id_atributo === a.id_atributo && (
              <Check size={14} className="text-primary flex-shrink-0" />
            )}
          </div>
        </button>
      ))}
      {mostrarCriar && (
        <button
          type="button"
          className="w-full text-left px-3 py-2.5 text-sm hover:bg-primary/5 border-t border-border flex items-center gap-2"
          onMouseDown={(e) => { e.preventDefault(); criarNovo(); }}
        >
          <Plus size={14} className="text-primary flex-shrink-0" />
          <span className="text-primary font-medium">
            Criar &ldquo;{query.trim()}&rdquo;
          </span>
        </button>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={inputRef}
        className={inputClassName}
        placeholder="Ex: Cor, Tamanho, Volume..."
        value={query}
        autoComplete="off"
        onChange={(e) => {
          setQuery(e.target.value);
          updateDropdownPosition();
          setOpen(true);
          if (e.target.value !== value.nome_atributo) {
            onChange({ id_atributo: null, nome_atributo: e.target.value, id_unidade: null, nome_unidade: null });
          }
        }}
        onFocus={() => {
          updateDropdownPosition();
          setOpen(true);
        }}
      />
      {dropdown && createPortal(dropdown, document.body)}
    </div>
  );
}

/* ── combobox de unidades ── */
interface UnidadeComboboxProps {
  value: string;
  unidades: UnidadeModel[];
  onChange: (val: { id_unidade: number | null; nome_unidade: string }) => void;
  inputClassName?: string;
}

function UnidadeCombobox({ value, unidades, onChange, inputClassName }: UnidadeComboboxProps) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value); }, [value]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        if (query.trim() && query !== value) setQuery(value);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [query, value]);

  function updatePos() {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 130) {
        setDropdownStyle({ position: "fixed", bottom: window.innerHeight - rect.top + 4, left: rect.left, width: rect.width, zIndex: 9999 });
      } else {
        setDropdownStyle({ position: "fixed", top: rect.bottom + 4, left: rect.left, width: rect.width, zIndex: 9999 });
      }
    }
  }

  const normalizado = query.trim().toLowerCase();
  const filtradas = unidades.filter((u) => u.nome_unidade.toLowerCase().includes(normalizado));
  const matchExata = unidades.find((u) => u.nome_unidade.toLowerCase() === normalizado);
  const mostrarCriar = query.trim() !== "" && !matchExata;

  const dropdown = open && (filtradas.length > 0 || mostrarCriar) && (
    <div style={dropdownStyle} className="bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-[122px] overflow-y-auto">
      {query.trim() !== "" && (
        <button type="button"
          className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted/60"
          onMouseDown={(e) => { e.preventDefault(); setQuery(""); setOpen(false); onChange({ id_unidade: null, nome_unidade: "" }); }}
        >
          <span className="text-muted-foreground">Nenhuma</span>
        </button>
      )}
      {filtradas.map((u) => (
        <button key={u.id_unidade} type="button"
          className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted/60 flex items-center justify-between gap-2"
          onMouseDown={(e) => { e.preventDefault(); setQuery(u.nome_unidade); setOpen(false); onChange({ id_unidade: u.id_unidade, nome_unidade: u.nome_unidade }); }}
        >
          <span className="font-medium text-foreground">{u.nome_unidade}</span>
          {value === u.nome_unidade && <Check size={14} className="text-primary flex-shrink-0" />}
        </button>
      ))}
      {mostrarCriar && (
        <button type="button"
          className="w-full text-left px-3 py-2.5 text-sm hover:bg-primary/5 border-t border-border flex items-center gap-2"
          onMouseDown={(e) => { e.preventDefault(); const nome = query.trim(); setOpen(false); onChange({ id_unidade: null, nome_unidade: nome }); }}
        >
          <Plus size={14} className="text-primary flex-shrink-0" />
          <span className="text-primary font-medium">Criar &ldquo;{query.trim()}&rdquo;</span>
        </button>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <input ref={inputRef} className={inputClassName} placeholder="Ex: ml, kg, cm..."
        value={query} autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); updatePos(); setOpen(true); onChange({ id_unidade: null, nome_unidade: e.target.value }); }}
        onFocus={() => { updatePos(); setOpen(true); }}
      />
      {dropdown && createPortal(dropdown, document.body)}
    </div>
  );
}

/* ── combobox de categoria ML (busca ao vivo na API do Mercado Livre) ── */
interface CategoriaMLComboboxProps {
  value: { codigo: string | null; nome: string };
  onChange: (val: { codigo: string | null; nome: string }) => void;
  inputClassName?: string;
}

function CategoriaMLCombobox({ value, onChange, inputClassName }: CategoriaMLComboboxProps) {
  const [query, setQuery] = useState(value.nome);
  const [open, setOpen] = useState(false);
  const [resultados, setResultados] = useState<CategoriaMLModel[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [erroBusca, setErroBusca] = useState<string | null>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setQuery(value.nome); }, [value.nome]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setOpen(false);
        if (query.trim() && query !== value.nome) setQuery(value.nome);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [query, value.nome]);

  function updatePos() {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const DROPDOWN_H = 220;
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < DROPDOWN_H + 8) {
        setDropdownStyle({ position: "fixed", bottom: window.innerHeight - rect.top + 4, left: rect.left, width: rect.width, zIndex: 9999 });
      } else {
        setDropdownStyle({ position: "fixed", top: rect.bottom + 4, left: rect.left, width: rect.width, zIndex: 9999 });
      }
    }
  }

  function buscar(termo: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!termo.trim()) { setResultados([]); setErroBusca(null); return; }
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await fetch(`/api/categorias/buscar-ml?q=${encodeURIComponent(termo.trim())}`, { credentials: "include" });
        const data = await res.json();
        if (res.ok) {
          setResultados(data.resultados ?? []);
          setErroBusca(null);
        } else {
          setResultados([]);
          setErroBusca(data.error || "Erro ao buscar categorias no Mercado Livre.");
        }
      } catch {
        setResultados([]);
        setErroBusca("Erro ao buscar categorias no Mercado Livre.");
      } finally {
        setBuscando(false);
      }
    }, 400);
  }

  function selecionar(r: CategoriaMLModel) {
    setQuery(r.category_name);
    setOpen(false);
    onChange({ codigo: r.category_id, nome: r.category_name });
  }

  const dropdown = open && query.trim() !== "" && (
    <div ref={dropdownRef} style={dropdownStyle} className="bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-[220px] overflow-y-auto">
      {buscando && <div className="px-3 py-2.5 text-xs text-muted-foreground">Buscando no Mercado Livre...</div>}
      {!buscando && erroBusca && (
        <div className="px-3 py-2.5 text-xs text-destructive">{erroBusca}</div>
      )}
      {!buscando && !erroBusca && resultados.length === 0 && (
        <div className="px-3 py-2.5 text-xs text-muted-foreground">Nenhuma categoria encontrada.</div>
      )}
      {!buscando && resultados.map((r) => (
        <button key={r.category_id} type="button"
          className="w-full text-left px-3 py-2.5 text-sm hover:border-ring/60 flex items-center justify-between gap-2"
          onMouseDown={(e) => { e.preventDefault(); selecionar(r); }}
        >
          <span className="font-medium text-foreground">{r.category_name}</span>
          <span className="text-[11px] text-muted-foreground font-mono flex-shrink-0">{r.category_id}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <MagnifyingGlass size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          className={`${inputClassName} pl-8`}
          placeholder="Buscar categoria no Mercado Livre..."
          value={query}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            updatePos();
            setOpen(true);
            buscar(e.target.value);
            if (value.codigo) onChange({ codigo: null, nome: e.target.value });
          }}
          onFocus={() => { updatePos(); setOpen(true); }}
        />
      </div>
      {dropdown && createPortal(dropdown, document.body)}
    </div>
  );
}

/* ── página principal ── */
const CreateCategorie = () => {
  const navigate = useNavigate();
  const { adicionarCategoria } = useCategorieContext();
  const { setDirty } = useUnsavedChanges();

  const [nomeCategoria, setNomeCategoria] = useState("");
  const [codigoCategoriaML, setCodigoCategoriaML] = useState<string | null>(null);
  const [nomeCategoriaML, setNomeCategoriaML] = useState("");
  const [salvando, setSalvando] = useState(false);

  const [atributos, setAtributos] = useState<AtributoRow[]>([]);
  const [atributosDisponiveis, setAtributosDisponiveis] = useState<AtributoModel[]>([]);
  const [unidades, setUnidades] = useState<UnidadeModel[]>([]);
  const [opcaoInputs, setOpcaoInputs] = useState<Record<number, string>>({});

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
    setAtributos((prev) => [
      ...prev,
      { rowId: Date.now(), id_atributo: null, nome_atributo: "", id_unidade: null, nome_unidade: "", codigo_atributo_ml: null, permite_variacao: false, variante: false, obrigatorio: false, opcoes: [] },
    ]);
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
          ...(atributoCompleto?.opcoes?.length
            ? { opcoes: atributoCompleto.opcoes.map((o, i) => ({ rowId: i, valor: o.valor_atributo_opcao })) }
            : {}),
        };
      }),
    );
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

      const atributosML: { nome_atributo: string; codigo_atributo_ml: string; obrigatorio: boolean; permite_variacao: boolean; variante: boolean; opcoes: string[]; unidade_ml: string | null }[] = data.atributos ?? [];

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

  const inputBase =
    "w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-border";

  return (
    <div className="bg-background min-h-screen">
      <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
        <header className="mb-8 flex items-center gap-4">
          <Link to="/categorias">
            <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
              <ArrowLeft size={18} />
            </Button>
          </Link>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6" onChangeCapture={() => setDirty(true)}>
          {/* Nome */}
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col gap-2 border-b border-border">
              <div className="text-base font-bold text-foreground">Informações da Categoria</div>
              <div className="text-sm text-muted-foreground">Defina o nome para identificação interna.</div>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div className="space-y-1.5 max-w-md">
                <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                  Nome da Categoria <span className="text-destructive">*</span>
                </Label>
                <input
                  className={inputBase}
                  placeholder="Ex: Calçados, Cosméticos, Eletrônicos"
                  value={nomeCategoria}
                  onChange={(e) => setNomeCategoria(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 max-w-md">
                <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                  Categoria no Mercado Livre
                </Label>
                <CategoriaMLCombobox
                  value={{ codigo: codigoCategoriaML, nome: nomeCategoriaML }}
                  onChange={(val) => {
                    setDirty(true);
                    setCodigoCategoriaML(val.codigo);
                    setNomeCategoriaML(val.nome);
                    if (val.codigo) importarAtributosDaCategoriaML(val.codigo);
                  }}
                  inputClassName={inputBase}
                />
                <p className="text-[11px] text-muted-foreground">
                  Vincula a uma categoria real do ML — necessário pra publicar anúncios e importar atributos (Cor, Tamanho, etc).
                </p>
              </div>
            </div>
          </div>

          {/* Atributos */}
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-border">
              <div>
                <div className="text-base font-bold text-foreground">Atributos</div>
                <div className="text-sm text-muted-foreground mt-0.5">
                  Características dos produtos desta categoria. Atributos novos são criados automaticamente.
                </div>
              </div>
              <Button
                type="button"
                onClick={addAtributoRow}
                className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
              >
                <Plus size={18} />
                Adicionar Atributo
              </Button>
            </div>

            <div className="px-6 py-5 space-y-3">
              {atributos.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhum atributo adicionado. A categoria pode ser criada sem atributos.
                </p>
              )}

              {atributos.map((row, index) => (
                <div
                  key={row.rowId}
                  className="flex flex-col gap-3 p-4 border border-border rounded-xl bg-muted/40"
                >
                  {/* Linha principal */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
                    {/* Nome — combobox */}
                    <div className="flex-1 space-y-1.5 min-w-0 w-full sm:w-auto">
                      <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1.5">
                        Atributo {index + 1}
                        {row.codigo_atributo_ml ? (
                          <span className="normal-case text-[10px] font-medium text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                            ML: {row.codigo_atributo_ml}
                          </span>
                        ) : (
                          <span className="normal-case text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                            Local
                          </span>
                        )}
                      </Label>
                      <AtributoCombobox
                        value={{ id_atributo: row.id_atributo, nome_atributo: row.nome_atributo }}
                        atributosDisponiveis={atributosDisponiveis}
                        onChange={(val) => { setDirty(true); updateAtributoNome(row.rowId, val); }}
                        inputClassName={inputBase}
                      />
                    </div>

                    {/* Unidade */}
                    <div className="space-y-1.5 w-full sm:w-36">
                      <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                        Unidade
                      </Label>
                      <UnidadeCombobox
                        value={row.nome_unidade}
                        unidades={unidades}
                        onChange={(u) => {
                          setDirty(true);
                          setAtributos((prev) =>
                            prev.map((a) => a.rowId === row.rowId ? { ...a, id_unidade: u.id_unidade, nome_unidade: u.nome_unidade } : a)
                          );
                        }}
                        inputClassName={inputBase}
                      />
                    </div>

                    {/* Checkboxes */}
                    <div className="flex gap-4 pb-1.5">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="accent-primary w-4 h-4 disabled:opacity-40"
                          checked={row.variante}
                          disabled={!!row.codigo_atributo_ml && !row.permite_variacao}
                          onChange={(e) => updateAtributoField(row.rowId, "variante", e.target.checked)}
                        />
                        <span
                          className="text-sm font-medium text-foreground"
                          title={
                            !!row.codigo_atributo_ml && !row.permite_variacao
                              ? "O Mercado Livre não aceita variação por este atributo nesta categoria. Marcar assim publicaria os produtos como anúncios soltos, sem virar uma família."
                              : "Atributo que diferencia os produtos de uma mesma família (Cor, Tamanho...)."
                          }
                        >
                          Variante
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="accent-primary w-4 h-4"
                          checked={row.obrigatorio}
                          onChange={(e) => updateAtributoField(row.rowId, "obrigatorio", e.target.checked)}
                        />
                        <span className="text-sm font-medium text-foreground">Obrigatório</span>
                      </label>
                    </div>

                    {/* Remover */}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => removeAtributoRow(row.rowId)}
                      className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border-destructive/30 h-[38px] px-3 flex-shrink-0"
                    >
                      <Trash size={16} />
                    </Button>
                  </div>

                  {/* Opções predefinidas */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
                    <span className="text-[11px] font-semibold text-foreground/40 uppercase tracking-wide shrink-0 mr-0.5">
                      Opções:
                    </span>
                    {row.opcoes.map((op) => (
                      <span
                        key={op.rowId}
                        className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-medium px-2 py-0.5 rounded-full"
                      >
                        {op.valor}
                        <button
                          type="button"
                          onClick={() => removeOpcao(row.rowId, op.rowId)}
                          className="hover:text-primary/60 transition-colors"
                        >
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        placeholder="Nova opção..."
                        value={opcaoInputs[row.rowId] ?? ""}
                        onChange={(e) =>
                          setOpcaoInputs((prev) => ({ ...prev, [row.rowId]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); addOpcao(row.rowId); }
                        }}
                        className="text-xs border-b border-border bg-transparent outline-none w-28 py-0.5 text-foreground placeholder:text-muted-foreground/60"
                      />
                      <button
                        type="button"
                        onClick={() => addOpcao(row.rowId)}
                        className="text-primary hover:text-primary/70 transition-colors"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted flex items-center justify-end gap-3">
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

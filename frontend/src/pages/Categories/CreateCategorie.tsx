import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Plus, ArrowLeft, Trash, Check } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCategorieContext } from "@/Context/CategoriesContext";
import type { AtributoInput, AtributoModel, UnidadeModel } from "@/model/categoriaModel";

/* ── tipos locais ── */
type AtributoRow = {
  rowId: number;
  id_atributo: number | null;
  nome_atributo: string;
  id_unidade: number | null;
  variante: boolean;
  obrigatorio: boolean;
};

/* ── combobox de atributos ── */
interface AtributoComboboxProps {
  value: { id_atributo: number | null; nome_atributo: string };
  atributosDisponiveis: AtributoModel[];
  onChange: (val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null }) => void;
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
    onChange({ id_atributo: a.id_atributo, nome_atributo: a.nome_atributo, id_unidade: a.id_unidade });
  }

  function criarNovo() {
    const nome = query.trim();
    setOpen(false);
    onChange({ id_atributo: null, nome_atributo: nome, id_unidade: null });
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
            onChange({ id_atributo: null, nome_atributo: e.target.value, id_unidade: null });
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

/* ── página principal ── */
const CreateCategorie = () => {
  const navigate = useNavigate();
  const { adicionarCategoria } = useCategorieContext();

  const [nomeCategoria, setNomeCategoria] = useState("");
  const [salvando, setSalvando] = useState(false);

  const [atributos, setAtributos] = useState<AtributoRow[]>([]);
  const [atributosDisponiveis, setAtributosDisponiveis] = useState<AtributoModel[]>([]);
  const [unidades, setUnidades] = useState<UnidadeModel[]>([]);

  useEffect(() => {
    fetch("/api/atributos/", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAtributosDisponiveis(d.atributos ?? []));

    fetch("/api/atributos/unidades", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setUnidades(d.unidades ?? []));
  }, []);

  function addAtributoRow() {
    setAtributos((prev) => [
      ...prev,
      {
        rowId: Date.now(),
        id_atributo: null,
        nome_atributo: "",
        id_unidade: null,
        variante: false,
        obrigatorio: false,
      },
    ]);
  }

  function removeAtributoRow(rowId: number) {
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
    val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null },
  ) {
    setAtributos((prev) =>
      prev.map((a) =>
        a.rowId === rowId
          ? {
              ...a,
              id_atributo: val.id_atributo,
              nome_atributo: val.nome_atributo,
              id_unidade: val.id_unidade ?? a.id_unidade,
            }
          : a,
      ),
    );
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
        variante: a.variante,
        obrigatorio: a.obrigatorio,
      }));

      await adicionarCategoria(nomeCategoria.trim(), payload);
      toast.success("Categoria cadastrada com sucesso!");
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

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Nome */}
          <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
            <div className="px-6 py-4 flex flex-col gap-2 border-b border-border">
              <div className="text-base font-bold text-foreground">Informações da Categoria</div>
              <div className="text-sm text-muted-foreground">Defina o nome para identificação interna.</div>
            </div>
            <div className="px-6 py-5">
              <div className="space-y-1.5 max-w-md">
                <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                  Nome da Categoria <span className="text-red-400">*</span>
                </Label>
                <input
                  className={inputBase}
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
                  className="flex flex-col sm:flex-row items-start sm:items-end gap-3 p-4 border border-border rounded-xl bg-muted/40"
                >
                  {/* Nome — combobox */}
                  <div className="flex-1 space-y-1.5 min-w-0 w-full sm:w-auto">
                    <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                      Atributo {index + 1}
                    </Label>
                    <AtributoCombobox
                      value={{ id_atributo: row.id_atributo, nome_atributo: row.nome_atributo }}
                      atributosDisponiveis={atributosDisponiveis}
                      onChange={(val) => updateAtributoNome(row.rowId, val)}
                      inputClassName={inputBase}
                    />
                  </div>

                  {/* Unidade */}
                  <div className="space-y-1.5 w-full sm:w-36">
                    <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">
                      Unidade
                    </Label>
                    <Select
                      value={row.id_unidade !== null ? String(row.id_unidade) : "__nenhuma"}
                      onValueChange={(v) =>
                        updateAtributoField(row.rowId, "id_unidade", v === "__nenhuma" ? null : Number(v))
                      }
                    >
                      <SelectTrigger className="w-full bg-muted border-transparent h-[38px] text-sm font-medium hover:border-ring/60 focus:ring-1 focus:ring-ring">
                        <SelectValue placeholder="Nenhuma" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="__nenhuma">
                            <span className="text-muted-foreground">Nenhuma</span>
                          </SelectItem>
                          {unidades.map((u) => (
                            <SelectItem key={u.id_unidade} value={String(u.id_unidade)}>
                              {u.nome_unidade}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Checkboxes */}
                  <div className="flex gap-4 pb-1.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="accent-primary w-4 h-4"
                        checked={row.variante}
                        onChange={(e) => updateAtributoField(row.rowId, "variante", e.target.checked)}
                      />
                      <span className="text-sm font-medium text-foreground">Variante</span>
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
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 h-[38px] px-3 flex-shrink-0"
                  >
                    <Trash size={16} />
                  </Button>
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

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Plus } from "@phosphor-icons/react";
import type { AtributoModel } from "@/model/categoriaModel";

/* ── combobox de atributos (usado por CreateCategorie e EditCategorie) ── */
interface AtributoComboboxProps {
  value: { id_atributo: number | null; nome_atributo: string };
  atributosDisponiveis: AtributoModel[];
  onChange: (val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null; nome_unidade: string | null }) => void;
  inputClassName?: string;
}

export default function AtributoCombobox({ value, atributosDisponiveis, onChange, inputClassName }: AtributoComboboxProps) {
  const [query, setQuery] = useState(value.nome_atributo);
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value.nome_atributo); }, [value.nome_atributo]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setOpen(false);
        if (query.trim() && query !== value.nome_atributo) setQuery(value.nome_atributo);
      }
    }
    document.addEventListener("pointerdown", handleClick);
    return () => document.removeEventListener("pointerdown", handleClick);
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
  const filtrados = atributosDisponiveis.filter((a) => a.nome_atributo.toLowerCase().includes(normalizado));
  const matchExato = atributosDisponiveis.find((a) => a.nome_atributo.toLowerCase() === normalizado);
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
    <div ref={dropdownRef} style={dropdownStyle} className="bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-[122px] overflow-y-auto">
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

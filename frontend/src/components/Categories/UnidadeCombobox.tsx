import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Plus } from "@phosphor-icons/react";
import type { UnidadeModel } from "@/model/categoriaModel";

/* ── combobox de unidades (usado por CreateCategorie e EditCategorie) ── */
interface UnidadeComboboxProps {
  value: string;
  unidades: UnidadeModel[];
  onChange: (val: { id_unidade: number | null; nome_unidade: string }) => void;
  inputClassName?: string;
}

export default function UnidadeCombobox({ value, unidades, onChange, inputClassName }: UnidadeComboboxProps) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value); }, [value]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setOpen(false);
        if (query.trim() && query !== value) setQuery(value);
      }
    }
    document.addEventListener("pointerdown", handleClick);
    return () => document.removeEventListener("pointerdown", handleClick);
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
    <div ref={dropdownRef} style={dropdownStyle} className="bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-[122px] overflow-y-auto">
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

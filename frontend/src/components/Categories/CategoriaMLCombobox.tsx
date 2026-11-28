import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import type { CategoriaMLModel } from "@/model/categoriaModel";

/* ── combobox de categoria ML (busca ao vivo na API do Mercado Livre; usado por CreateCategorie e EditCategorie) ── */

// Categoria escolhida. Com codigo preenchido o campo de busca vira um cartão com o caminho — nomes
// repetidos ("Perfumes", "Calças") só se distinguem pelo caminho que vem da árvore de categorias.
type ValorCategoriaML = { codigo: string | null; nome: string; caminho?: string | null };

interface CategoriaMLComboboxProps {
  value: ValorCategoriaML;
  onChange: (val: ValorCategoriaML) => void;
  inputClassName?: string;
}

// Mesma conta do dropdown (2 opções podem somar ~300px de altura).
const DROPDOWN_H = 320;

// Exibição compacta em pt-BR: 670194 → "670 mil", 205 → "205".
const anunciosCompactos = new Intl.NumberFormat("pt-BR", { notation: "compact" });

// Caminho sem o último item, porque ele é o nome da própria categoria
// ("Beleza e Cuidado Pessoal > Perfumes" → "Beleza e Cuidado Pessoal").
const caminhoAcimaDoNome = (caminho: string) => caminho.split(" > ").slice(0, -1).join(" › ");

export default function CategoriaMLCombobox({ value, onChange, inputClassName }: CategoriaMLComboboxProps) {
  const [query, setQuery] = useState(value.nome);
  const [editando, setEditando] = useState(false);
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

  // Depois de "Trocar" o cartão sai e o foco vai para o campo de busca que entra no lugar.
  useEffect(() => {
    if (editando) inputRef.current?.focus();
  }, [editando]);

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
    document.addEventListener("pointerdown", handleClick);
    return () => document.removeEventListener("pointerdown", handleClick);
  }, [query, value.nome]);

  function updatePos() {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < DROPDOWN_H + 8) {
        setDropdownStyle({ position: "fixed", bottom: window.innerHeight - rect.top + 4, left: rect.left, zIndex: 9999 });
      } else {
        setDropdownStyle({ position: "fixed", top: rect.bottom + 4, left: rect.left, zIndex: 9999 });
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
    setEditando(false);
    onChange({ codigo: r.category_id, nome: r.category_name, caminho: r.caminho ?? r.domain_name ?? null });
  }

  const dropdown = open && query.trim() !== "" && (
    <div ref={dropdownRef} style={dropdownStyle} className="bg-card border border-border rounded-xl shadow-lg overflow-hidden max-h-[320px] overflow-y-auto min-w-[28rem] max-w-[calc(100vw-1.5rem)]">
      {buscando && <div className="px-3 py-2.5 text-xs text-muted-foreground">Buscando no Mercado Livre...</div>}
      {!buscando && erroBusca && (
        <div className="px-3 py-2.5 text-xs text-destructive">{erroBusca}</div>
      )}
      {!buscando && !erroBusca && resultados.length === 0 && (
        <div className="px-3 py-2.5 text-xs text-muted-foreground">Nenhuma categoria encontrada.</div>
      )}
      {!buscando && resultados.map((r) => {
        const caminho = r.caminho ?? r.domain_name;
        return (
          <button key={r.category_id} type="button"
            className="w-full text-left px-3 py-2 text-sm hover:border-ring/60 flex items-start justify-between gap-3"
            onMouseDown={(e) => { e.preventDefault(); selecionar(r); }}
          >
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground truncate">{r.category_name}</span>
                {typeof r.total_anuncios === "number" && (
                  <span className="text-[11px] text-muted-foreground flex-shrink-0">
                    {anunciosCompactos.format(r.total_anuncios)} anúncios
                  </span>
                )}
              </div>
              {caminho && (
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                  <span className="truncate" title={caminho}>{caminhoAcimaDoNome(caminho)}</span>
                </div>
              )}
            </div>
            <span className="text-[10px] text-muted-foreground font-mono flex-shrink-0">{r.category_id}</span>
          </button>
        );
      })}
    </div>
  );

  // Com categoria escolhida (e fora do modo de troca), o campo de busca vira um cartão com o
  // caminho: é o que permite conferir qual "Perfumes" dentre os repetidos foi escolhido.
  if (value.codigo && !editando) {
    const caminho = value.caminho ?? value.nome;
    const partes = caminho ? caminho.split(" > ") : [];
    return (
      <div ref={containerRef} className="relative">
        <div className="rounded-xl border border-border bg-muted/40 px-3 py-2.5 flex items-center justify-between gap-3">
          <p className="text-sm text-foreground min-w-0 truncate" title={value.caminho ?? undefined}>
            {partes.map((parte, i) => (
              <span key={i}>
                {i > 0 && <span className="text-muted-foreground mx-1.5">›</span>}
                {i === partes.length - 1 ? (
                  <span className="font-semibold">{parte}</span>
                ) : (
                  <span className="text-muted-foreground">{parte}</span>
                )}
              </span>
            ))}
          </p>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[11px] text-muted-foreground font-mono">{value.codigo}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => { setEditando(true); onChange({ codigo: null, nome: "", caminho: null }); }}
            >
              Trocar
            </Button>
          </div>
        </div>
      </div>
    );
  }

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

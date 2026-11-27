import { useRef, useState } from "react";

import { CLASSE_CAMPO_COMPACTO } from "@/components/ui/form-styles";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SelectComBuscaProps {
  valor: string;
  onChange: (valor: string) => void;
  opcoes: { valor: string; rotulo: string }[];
  placeholder?: string;
  className?: string;
  invalido?: boolean;
}

// Select da casa com um campo de busca no topo da lista (CT-84.3): com dezenas de categorias ou
// famílias, rolar a lista inteira para achar uma é lento.
export function SelectComBusca({ valor, onChange, opcoes, placeholder, className, invalido }: SelectComBuscaProps) {
  const [busca, setBusca] = useState("");
  const campoBusca = useRef<HTMLInputElement>(null);
  const termo = busca.trim().toLowerCase();
  const filtradas = termo ? opcoes.filter((o) => o.rotulo.toLowerCase().includes(termo)) : opcoes;

  return (
    <Select
      value={valor}
      onValueChange={onChange}
      onOpenChange={(aberta) => {
        // Ao abrir, o Radix põe o foco no item selecionado; a busca só ganha o foco depois disso.
        if (aberta) setTimeout(() => campoBusca.current?.focus(), 0);
        else setBusca("");
      }}
    >
      <SelectTrigger aria-invalid={invalido} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        // Letra digitada com o foco num item (depois de passar o mouse) volta para a busca.
        onKeyDownCapture={(e) => {
          if (e.key.length === 1 && e.target !== campoBusca.current) campoBusca.current?.focus();
        }}
      >
        <div className="sticky top-0 z-10 bg-popover p-1.5">
          <input
            className={CLASSE_CAMPO_COMPACTO}
            placeholder="Buscar..."
            value={busca}
            ref={campoBusca}
            onChange={(e) => setBusca(e.target.value)}
            // O Select do Radix usa as letras digitadas para pular entre itens e roubaria o foco da
            // busca; setas, Enter e Esc continuam com ele, para navegar e escolher pelo teclado.
            onKeyDown={(e) => {
              if (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete") e.stopPropagation();
            }}
          />
        </div>
        <SelectGroup>
          {filtradas.map((o) => (
            <SelectItem key={o.valor} value={o.valor}>
              {o.rotulo}
            </SelectItem>
          ))}
        </SelectGroup>
        {filtradas.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum resultado.</p>}
      </SelectContent>
    </Select>
  );
}

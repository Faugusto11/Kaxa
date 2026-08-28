import { useState } from "react";

import type { AtributoOpcaoModel } from "@/model/categoriaModel";

interface OpcaoComboboxProps {
  opcoes: AtributoOpcaoModel[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputClassName?: string;
  children?: React.ReactNode;
}

// Campo de atributo com lista fechada do Mercado Livre (value_type "list"): mostra as opções
// importadas da categoria, mas não impede digitar fora delas — o ML casa o value_name livre com um
// value_id quando reconhece o texto, e a lista local pode estar defasada em relação à categoria.
// Usado no cadastro de produto e na configuração do anúncio, para que o mesmo atributo se comporte
// igual nos dois lugares.
export function OpcaoCombobox({ opcoes, value, onChange, placeholder, inputClassName, children }: OpcaoComboboxProps) {
  const [open, setOpen] = useState(false);

  const normalizado = value.trim().toLowerCase();
  const filtradas = opcoes.filter((o) => o.valor_atributo_opcao.toLowerCase().includes(normalizado));

  return (
    <div className="relative">
      <input
        className={inputClassName}
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {children}
      {open && filtradas.length > 0 && (
        <div className="absolute z-10 mt-1 w-full rounded-xl border border-border bg-card shadow-lg overflow-hidden max-h-[130px] overflow-y-auto">
          {filtradas.map((o) => (
            <button
              key={o.id_atributo_opcao}
              type="button"
              className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted/60 font-medium text-foreground"
              onMouseDown={(e) => { e.preventDefault(); onChange(o.valor_atributo_opcao); setOpen(false); }}
            >
              {o.valor_atributo_opcao}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default OpcaoCombobox;

import { useState } from "react";

import type { AtributoOpcaoModel } from "@/model/categoriaModel";

interface OpcaoComboboxProps {
  opcoes: AtributoOpcaoModel[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputClassName?: string;
  // Lista fechada: o atributo veio do Mercado Livre (tem codigo_atributo_ml) e as opções são os
  // values da categoria. Nesse caso o campo só grava valor escolhido da lista — ver abaixo.
  restrito?: boolean;
  children?: React.ReactNode;
}

// Campo de atributo com lista de valores.
//
// Quando o atributo é do Mercado Livre (`restrito`), a lista é FECHADA: o ML casa o value_name
// enviado com um value_id da categoria e, se não reconhece o texto, recusa a publicação inteira
// ("Attribute [GENDER] is not valid, item values [(null:Feminina)]"). Digitar aqui só filtra a
// lista; o valor gravado é sempre um item escolhido, e o que foi digitado à toa é descartado ao
// sair do campo. Se o valor certo não está na lista, o caminho é reimportar os atributos do ML na
// categoria — a lista local é um espelho e envelhece.
//
// Em atributo local (sem código do ML) a lista é só uma sugestão e o campo aceita valor novo.
// Usado no cadastro/edição de produto e na configuração do anúncio, para o mesmo atributo se
// comportar igual nos três lugares.
export function OpcaoCombobox({ opcoes, value, onChange, placeholder, inputClassName, restrito, children }: OpcaoComboboxProps) {
  const [open, setOpen] = useState(false);
  // Só existe no modo restrito: o que está sendo digitado para filtrar, ainda não gravado.
  const [busca, setBusca] = useState<string | null>(null);

  const exibido = busca ?? value;
  const normalizado = exibido.trim().toLowerCase();
  const filtradas = opcoes.filter((o) => o.valor_atributo_opcao.toLowerCase().includes(normalizado));

  const fechar = () => {
    setOpen(false);
    setBusca(null);
  };

  return (
    <div className="relative">
      <input
        className={inputClassName}
        placeholder={placeholder}
        value={exibido}
        autoComplete="off"
        onChange={(e) => {
          if (restrito) setBusca(e.target.value);
          else onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(fechar, 150)}
      />
      {children}
      {open && (filtradas.length > 0 || restrito) && (
        <div className="absolute z-10 mt-1 w-full rounded-xl border border-border bg-card shadow-lg overflow-hidden max-h-[130px] overflow-y-auto">
          {filtradas.map((o) => (
            <button
              key={o.id_atributo_opcao}
              type="button"
              className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted/60 font-medium text-foreground"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(o.valor_atributo_opcao);
                fechar();
              }}
            >
              {o.valor_atributo_opcao}
            </button>
          ))}
          {restrito && filtradas.length === 0 && (
            <p className="px-3 py-2.5 text-xs text-muted-foreground">
              Nenhum valor da lista do Mercado Livre corresponde. Reimporte os atributos da categoria
              se o valor certo não aparecer.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default OpcaoCombobox;

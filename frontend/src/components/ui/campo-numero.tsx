import { useState, type ComponentProps } from "react";
import { lerNumero, soDecimal, soDigitos } from "@/lib/numeros";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange"> & {
  valor: number | null | undefined;
  // Campo vazio chega como NaN; a tela recusa ao salvar.
  onValor: (valor: number) => void;
  // 0 = inteiro.
  casas?: number;
};

// Campo numérico que pode ficar vazio enquanto se digita e não aceita letra. O texto é guardado à
// parte do número para não perder a vírgula no meio da digitação ("12,").
export function CampoNumero({ valor, onValor, casas = 0, ...props }: Props) {
  const numero = Number(valor ?? NaN);
  const [texto, setTexto] = useState("");
  const exibido = Object.is(lerNumero(texto), numero)
    ? texto
    : Number.isFinite(numero) ? String(numero).replace(".", ",") : "";

  return (
    <input
      {...props}
      type="text"
      inputMode={casas ? "decimal" : "numeric"}
      autoComplete="off"
      value={exibido}
      onChange={(e) => {
        const novo = casas ? soDecimal(e.target.value, casas) : soDigitos(e.target.value);
        setTexto(novo);
        onValor(lerNumero(novo));
      }}
    />
  );
}

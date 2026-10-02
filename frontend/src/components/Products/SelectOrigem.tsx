import { ORIGENS_MERCADORIA } from "@/lib/origemMercadoria";

// Seletor da origem da mercadoria; "" no select = não informada (null).
export default function SelectOrigem({
  valor,
  onChange,
  className,
}: {
  valor: number | null | undefined;
  onChange: (valor: number | null) => void;
  className?: string;
}) {
  return (
    <select
      className={className}
      value={valor ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
    >
      <option value="">Não informada</option>
      {ORIGENS_MERCADORIA.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.rotulo}
        </option>
      ))}
    </select>
  );
}

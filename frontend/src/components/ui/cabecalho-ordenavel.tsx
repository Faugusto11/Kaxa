import { ArrowDown, ArrowUp, ArrowsDownUp, X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Ordenacao } from "@/lib/ordenacao";

const ROTULOS = {
  texto: ["A → Z", "Z → A"],
  numero: ["Menor → Maior", "Maior → Menor"],
  data: ["Mais antiga primeiro", "Mais recente primeiro"],
} as const;

// Cabeçalho de tabela com o menu de ordenação de Anúncios: crescente, decrescente e limpar.
export function CabecalhoOrdenavel({
  rotulo,
  coluna,
  tipo = "texto",
  ordem,
  onOrdenar,
  className,
  alinhar = "start",
}: {
  rotulo: string;
  coluna: string;
  tipo?: keyof typeof ROTULOS;
  ordem: Ordenacao;
  onOrdenar: (ordem: Ordenacao) => void;
  className?: string;
  alinhar?: "start" | "center" | "end";
}) {
  const ativa = ordem?.coluna === coluna ? ordem.direcao : null;
  const [rotuloAsc, rotuloDesc] = ROTULOS[tipo];
  return (
    <th className={cn("px-4 md:px-6 py-4", className)} aria-sort={ativa === "asc" ? "ascending" : ativa === "desc" ? "descending" : undefined}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "flex w-full items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors cursor-pointer",
              alinhar === "center" && "justify-center",
              alinhar === "end" && "justify-end",
            )}
          >
            {rotulo}
            {ativa === "asc" ? (
              <ArrowUp size={11} className="text-primary flex-shrink-0" />
            ) : ativa === "desc" ? (
              <ArrowDown size={11} className="text-primary flex-shrink-0" />
            ) : (
              <ArrowsDownUp size={11} className="opacity-30 flex-shrink-0" />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={alinhar} className="w-48">
          <DropdownMenuItem className={cn("gap-2 cursor-pointer", ativa === "asc" && "text-primary")} onClick={() => onOrdenar({ coluna, direcao: "asc" })}>
            <ArrowUp size={13} />
            {rotuloAsc}
          </DropdownMenuItem>
          <DropdownMenuItem className={cn("gap-2 cursor-pointer", ativa === "desc" && "text-primary")} onClick={() => onOrdenar({ coluna, direcao: "desc" })}>
            <ArrowDown size={13} />
            {rotuloDesc}
          </DropdownMenuItem>
          {ativa && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 cursor-pointer text-muted-foreground" onClick={() => onOrdenar(null)}>
                <X size={13} />
                Limpar
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </th>
  );
}

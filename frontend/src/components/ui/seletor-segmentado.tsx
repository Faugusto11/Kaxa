import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Seletor segmentado (abas em pílula, Claro/Escuro/Sistema, níveis de permissão), num lugar só
// (#66). Antes cada tela tinha a sua cópia, com a opção ativa em bg-card sobre bg-muted: 1,03:1
// no tema claro, praticamente invisível. A opção ativa agora é verde cheio.

export type OpcaoSegmentada<T extends string> = {
  valor: T;
  rotulo: ReactNode;
  icone?: ReactNode;
  desabilitado?: boolean;
  dica?: string;
};

const TAMANHOS = {
  // Abas de página e filtros ao lado da busca: 42px, a altura dos campos vizinhos.
  grande: { caixa: "rounded-xl p-1", opcao: "px-4 py-1.5 rounded-lg text-sm" },
  // Escolhas dentro de um card (tema, filtro).
  medio: { caixa: "rounded-xl p-1", opcao: "px-3 py-1.5 rounded-lg text-xs" },
  // Linhas densas (níveis de permissão, status da variação).
  pequeno: { caixa: "rounded-lg p-0.5", opcao: "px-2.5 py-1 rounded-md text-xs" },
};

export function SeletorSegmentado<T extends string>({
  opcoes,
  valor,
  onChange,
  tamanho = "medio",
  classeAtiva = "bg-primary text-primary-foreground",
  className,
}: {
  opcoes: OpcaoSegmentada<T>[];
  valor: T | null;
  onChange: (valor: T) => void;
  tamanho?: keyof typeof TAMANHOS;
  // Troca a cor da opção ativa quando ela carrega significado (ex.: Pausado em amarelo).
  classeAtiva?: string | ((valor: T) => string);
  className?: string;
}) {
  const t = TAMANHOS[tamanho];
  return (
    <div
      role="radiogroup"
      className={cn("inline-flex items-center gap-1 border border-border bg-muted shrink-0", t.caixa, className)}
    >
      {opcoes.map((opcao) => {
        const ativa = opcao.valor === valor;
        const corAtiva = typeof classeAtiva === "function" ? classeAtiva(opcao.valor) : classeAtiva;
        return (
          <button
            key={opcao.valor}
            type="button"
            role="radio"
            aria-checked={ativa}
            disabled={opcao.desabilitado}
            title={opcao.dica}
            onClick={() => onChange(opcao.valor)}
            className={cn(
              "flex items-center gap-1.5 font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
              t.opcao,
              ativa ? corAtiva : "text-muted-foreground hover:text-foreground hover:bg-background",
            )}
          >
            {opcao.icone}
            {opcao.rotulo}
          </button>
        );
      })}
    </div>
  );
}

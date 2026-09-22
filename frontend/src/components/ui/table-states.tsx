import { ArrowClockwise } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/**
 * Linha de carregamento para o corpo de uma tabela. Evita que a listagem mostre o estado vazio
 * ("Nenhum X cadastrado") no intervalo entre montar a tela e a resposta da API chegar.
 */
export const TableLoadingRow = ({ colSpan, texto }: { colSpan: number; texto: string }) => (
  <tr>
    <td colSpan={colSpan} className="px-4 md:px-6 py-14 text-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <ArrowClockwise className="h-6 w-6 animate-spin" />
        <span className="text-sm">{texto}</span>
      </div>
    </td>
  </tr>
);

/**
 * Linha de estado vazio. `dica` só aparece quando a lista está de fato vazia (e não quando os
 * filtros é que não retornaram nada), para orientar o próximo passo sem confundir os dois casos.
 * `acao` é o botão que resolve o vazio, quando existe um; fica fora do parágrafo da dica, que é
 * texto corrido.
 */
export const TableEmptyRow = ({
  colSpan,
  icone: Icone,
  titulo,
  dica,
  acao,
}: {
  colSpan: number;
  icone: Icon;
  titulo: string;
  dica?: ReactNode;
  acao?: ReactNode;
}) => (
  <tr>
    <td colSpan={colSpan} className="px-4 md:px-6 py-14 text-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
          <Icone className="h-5 w-5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">{titulo}</p>
          {dica && <p className="text-xs text-muted-foreground mt-1">{dica}</p>}
        </div>
        {acao}
      </div>
    </td>
  </tr>
);

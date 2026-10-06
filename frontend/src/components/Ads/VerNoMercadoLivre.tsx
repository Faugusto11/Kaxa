import { useState } from "react";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAnuncioContext } from "@/Context/AdsContext";

type Variacao = { id: number; nome: string; permalink: string; encerrada: boolean };

// Botão "Ver no Mercado Livre". Anúncio de família é um MLB por variação, cada um com a própria
// página: o link do anúncio-pai abre só uma delas, e se o ML não as agrupou (atributos fixos
// diferentes, ver validarAtributosComunsFamilia no backend) a página nem oferece as outras. Por
// isso, com mais de um item, o botão abre a lista e cada variação leva à sua página. Os links vêm
// do detalhe do anúncio, buscado só quando o menu abre — a listagem não os traz.
const VerNoMercadoLivre = ({
  idAnuncio,
  permalink,
  totalItens,
}: {
  idAnuncio: number;
  permalink: string | null;
  totalItens: number;
}) => {
  const { buscarDetalheAnuncio } = useAnuncioContext();
  const [variacoes, setVariacoes] = useState<Variacao[] | null>(null);
  const [erro, setErro] = useState(false);

  const classeBotao = "h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted border-border";

  if (totalItens <= 1) {
    return permalink ? (
      <a href={permalink} target="_blank" rel="noopener noreferrer">
        <Button variant="outline" size="icon" className={classeBotao} title="Ver no Mercado Livre">
          <ArrowSquareOut size={15} />
        </Button>
      </a>
    ) : (
      <Button variant="outline" size="icon" className="h-8 w-8 text-muted-foreground/40 border-border/50 cursor-not-allowed" disabled title="Sem link disponível">
        <ArrowSquareOut size={15} />
      </Button>
    );
  }

  async function carregar(aberto: boolean) {
    if (!aberto || variacoes) return;
    try {
      const detalhe = await buscarDetalheAnuncio(idAnuncio);
      setVariacoes(
        detalhe.itens
          .filter((i) => i.permalink_anuncio_item)
          .map((i) => ({
            id: i.id_anuncio_item,
            nome: i.nome_anuncio_item || i.codigo_anuncio_item,
            permalink: i.permalink_anuncio_item as string,
            encerrada: i.status_anuncio_item === "encerrado",
          }))
          // Encerradas por último: a página delas existe, mas não vende.
          .sort((a, b) => Number(a.encerrada) - Number(b.encerrada)),
      );
      setErro(false);
    } catch {
      setErro(true);
    }
  }

  return (
    <DropdownMenu onOpenChange={carregar}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className={classeBotao} title="Ver no Mercado Livre (escolher variação)">
          <ArrowSquareOut size={15} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs">Ver variação no Mercado Livre</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {erro ? (
          <DropdownMenuItem disabled className="text-xs text-destructive">Não foi possível carregar as variações.</DropdownMenuItem>
        ) : variacoes === null ? (
          <DropdownMenuItem disabled className="text-xs">Carregando...</DropdownMenuItem>
        ) : variacoes.length === 0 ? (
          <DropdownMenuItem disabled className="text-xs">Nenhuma variação com link.</DropdownMenuItem>
        ) : (
          variacoes.map((v) => (
            <DropdownMenuItem key={v.id} asChild>
              <a href={v.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs">
                <ArrowSquareOut size={13} className="shrink-0 text-muted-foreground" />
                <span className="truncate">{v.nome}</span>
                {v.encerrada && <span className="ml-auto text-[10px] text-muted-foreground">encerrada</span>}
              </a>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default VerNoMercadoLivre;

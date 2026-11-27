import { Field, FieldLabel } from "@/components/ui/field";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const OPCOES_POR_PAGINA = ["10", "20", "50", "100"];

/**
 * Rodapé de paginação das tabelas — o mesmo desenho já usado em Produtos, Categorias, Famílias e
 * Anúncios, extraído para não ser recopiado a cada tela nova. Pagina em memória: as listagens do
 * sistema já trazem o período inteiro numa requisição, então virar página não vai ao servidor.
 *
 * Fica escondido quando tudo cabe numa página só — uma barra de navegação sem para onde navegar é
 * só ruído no rodapé.
 */
const PaginacaoTabela = ({
  total,
  pagina,
  onPaginaChange,
  porPagina,
  onPorPaginaChange,
  rotulo,
  id,
}: {
  total: number;
  pagina: number;
  onPaginaChange: (pagina: number) => void;
  porPagina: string;
  onPorPaginaChange: (porPagina: string) => void;
  rotulo: string;
  id: string;
}) => {
  const tamanho = parseInt(porPagina);
  const inicio = pagina * tamanho;
  const fim = inicio + tamanho;

  if (total <= tamanho) return null;

  return (
    <div className="px-4 md:px-6 py-4 border-t border-border flex items-center text-sm bg-sidebar">
      <div className="flex items-center justify-between gap-4 w-full">
        <Field orientation="horizontal" className="w-fit">
          <FieldLabel htmlFor={id}>{rotulo}</FieldLabel>
          <Select
            value={porPagina}
            onValueChange={(valor) => {
              onPorPaginaChange(valor);
              // Voltar ao início: a página 7 de uma lista de 10 em 10 não existe mais quando o
              // usuário passa para 100 por página.
              onPaginaChange(0);
            }}
          >
            <SelectTrigger className="w-20" id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectGroup>
                {OPCOES_POR_PAGINA.map((opcao) => (
                  <SelectItem key={opcao} value={opcao}>
                    {opcao}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                text="Anterior"
                className={`${inicio === 0 && "hover:none cursor-not-allowed pointer-events-none border-none opacity-50"} border border-ring cursor-pointer`}
                onClick={() => {
                  if (pagina > 0) onPaginaChange(pagina - 1);
                }}
              />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                text="Próximo"
                className={`${fim >= total && "hover:none cursor-not-allowed pointer-events-none border-none opacity-50"} border border-ring cursor-pointer`}
                onClick={() => {
                  if (fim < total) onPaginaChange(pagina + 1);
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  );
};

export default PaginacaoTabela;

import { Label } from "@/components/ui/label";
import { CLASSE_CAMPO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import type { AnuncioItemDetalhe, StatusAnuncio } from "@/model/anuncioModel";
import { STATUS_ITEM_CLASSE, STATUS_OPCOES, rotuloStatus } from "./variacoes";

type Props = {
  ehFamilia: boolean;
  itens: AnuncioItemDetalhe[];
  titulo: string;
  onTitulo: (valor: string) => void;
  descricao: string;
  onDescricao: (valor: string) => void;
  status: StatusAnuncio;
  onStatus: (valor: StatusAnuncio) => void;
};

// Seção de nome, status e descrição, dentro do card único da edição de anúncio.
const InformacoesGerais = ({ ehFamilia, itens, titulo, onTitulo, descricao, onDescricao, status, onStatus }: Props) => {
  const resumoStatusItens = ehFamilia
    ? (["ativo", "pausado", "encerrado"] as const)
        .map((s) => ({ s, n: itens.filter((i) => i.status_anuncio_item === s).length }))
        .filter((r) => r.n > 0)
    : [];

  // Estoque que ainda pode vender: encerrado não é exposto pelo Mercado Livre, então sai da soma.
  // O zerado existe na soma (o anúncio fica visível, só não vende), mas o número de itens assim
  // vira o alerta — é o caso que a tela de gravação bloqueia em "ativo com estoque 0".
  const itensVendaveis = itens.filter((i) => i.status_anuncio_item !== "encerrado");
  const estoqueVendavel = itensVendaveis.reduce((s, i) => s + (i.quantidade_anuncio_item || 0), 0);
  const itensZerados = itensVendaveis.filter((i) => i.quantidade_anuncio_item === 0).length;

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-bold text-foreground">Informações gerais</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* O campo é o nome (family_name), não o título: o Mercado Livre monta o título somando os
            atributos de variação a este nome. Por isso continua editável mesmo com venda — o que o
            ML congela após a primeira venda é o título derivado, não o nome. */}
        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="nome-anuncio" className={CLASSE_ROTULO}>
            Nome <span className="text-destructive">*</span>
          </Label>
          <input
            id="nome-anuncio"
            type="text"
            value={titulo}
            onChange={(e) => onTitulo(e.target.value)}
            maxLength={60}
            className={CLASSE_CAMPO}
          />
          <p className="text-xs text-muted-foreground flex items-center justify-between gap-3">
            <span>{titulo.length}/60</span>
            <span className="text-right">
              {ehFamilia ? "Sem cor nem tamanho, que o Mercado Livre acrescenta." : "O Mercado Livre monta o título a partir dele."}
            </span>
          </p>
        </div>

        {/* Coluna de status centrada horizontalmente no vão à direita do Nome (Opção 4): o select
            deixa de esticar até a borda e abraça o conteúdo; o que sobra fica igual dos dois lados.
            Os badges guardam as classes originais finos (px-2 py-0.5, text-[11px]) — só a posição muda. */}
        <div className="flex flex-col items-center gap-1.5 text-center">
          <Label htmlFor="status-anuncio" className={CLASSE_ROTULO}>
            Status
          </Label>
          {ehFamilia ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5 min-h-9">
              {resumoStatusItens.map(({ s, n }) => (
                <span key={s} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_ITEM_CLASSE[s]}`}>
                  {n} {rotuloStatus(s).toLowerCase()}
                </span>
              ))}
            </div>
          ) : (
            <select
              id="status-anuncio"
              value={status}
              onChange={(e) => onStatus(e.target.value as StatusAnuncio)}
              className={`${CLASSE_CAMPO.replace("w-full", "w-auto")} min-w-[9.5rem]`}
            >
              {STATUS_OPCOES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          )}

          {/* Leitura rápida de estoque na coluna do status — evita somar na cabeça ou abrir cada
              variação. Centrada para acompanhar o bloco inteiro. */}
          <p className="text-xs text-muted-foreground flex items-center justify-center flex-wrap gap-1.5">
            <span>
              <span className="font-semibold text-foreground">{estoqueVendavel}</span> un. à venda
            </span>
            {itensZerados > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-warning text-warning-foreground">
                {itensZerados} sem estoque
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="descricao-anuncio" className={CLASSE_ROTULO}>
          Descrição
        </Label>
        <textarea
          id="descricao-anuncio"
          value={descricao}
          onChange={(e) => onDescricao(e.target.value)}
          rows={5}
          className={`${CLASSE_CAMPO} resize-y`}
          placeholder="Descrição do anúncio..."
        />
      </div>
    </section>
  );
};

export default InformacoesGerais;

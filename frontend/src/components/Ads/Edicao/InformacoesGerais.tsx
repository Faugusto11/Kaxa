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

// Cartão de nome, status e descrição do anúncio.
const InformacoesGerais = ({ ehFamilia, itens, titulo, onTitulo, descricao, onDescricao, status, onStatus }: Props) => {
  const resumoStatusItens = ehFamilia
    ? (["ativo", "pausado", "encerrado"] as const)
        .map((s) => ({ s, n: itens.filter((i) => i.status_anuncio_item === s).length }))
        .filter((r) => r.n > 0)
    : [];

  return (
    <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <div className="text-base font-bold text-foreground">Informações gerais</div>
        <div className="text-sm text-muted-foreground mt-0.5">
          {ehFamilia ? "Valem para todas as variações." : "Nome, status e descrição do anúncio."}
        </div>
      </div>

      <div className="px-6 py-5 space-y-5">
        {/* O campo é o nome (family_name), não o título: o Mercado Livre monta o título somando os
            atributos de variação a este nome. Por isso continua editável mesmo com venda — o que o
            ML congela após a primeira venda é o título derivado, não o nome. */}
        <div className="space-y-1.5">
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
          <p className="text-xs text-muted-foreground">
            {titulo.length}/60 · Sem cor nem tamanho, que o Mercado Livre acrescenta.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="status-anuncio" className={CLASSE_ROTULO}>
            Status
          </Label>
          {ehFamilia ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {resumoStatusItens.map(({ s, n }) => (
                  <span key={s} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_ITEM_CLASSE[s]}`}>
                    {n} {rotuloStatus(s).toLowerCase()}
                  </span>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Cada variação tem o seu, em Variações.</p>
            </>
          ) : (
            <select
              id="status-anuncio"
              value={status}
              onChange={(e) => onStatus(e.target.value as StatusAnuncio)}
              className={CLASSE_CAMPO}
            >
              {STATUS_OPCOES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="descricao-anuncio" className={CLASSE_ROTULO}>
            Descrição
          </Label>
          <textarea
            id="descricao-anuncio"
            value={descricao}
            onChange={(e) => onDescricao(e.target.value)}
            rows={6}
            className={`${CLASSE_CAMPO} resize-y`}
            placeholder="Descrição do anúncio..."
          />
        </div>
      </div>
    </div>
  );
};

export default InformacoesGerais;

import { useState } from "react";
import { CaretDown, Plus, Trash, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { AtributoModel, UnidadeModel } from "@/model/categoriaModel";
import AtributoCombobox from "./AtributoCombobox";
import UnidadeCombobox from "./UnidadeCombobox";

/* ── linha de atributo de categoria + agrupamento em seções (usado por CreateCategorie e EditCategorie) ── */

export type AtributoRow = {
  rowId: number;
  id_atributo: number | null;
  nome_atributo: string;
  id_unidade: number | null;
  nome_unidade: string;
  codigo_atributo_ml: string | null;
  // value_type do ML: "list" fecha a lista no cadastro; os demais aceitam valor fora das opções.
  value_type_ml: string | null;
  permite_variacao: boolean;
  variante: boolean;
  obrigatorio: boolean;
  opcoes: { rowId: number; valor: string }[];
};

type IdSecaoAtributos = "obrigatorios-ml" | "variacao" | "outros-ml" | "locais";

export type SecaoAtributo = {
  id: IdSecaoAtributos;
  titulo: string;
  atributos: AtributoRow[];
};

// Seção "Outros do Mercado Livre" começa fechada; as demais abertas.
export const ESTADO_ABERTO_PADRAO_SECOES: Record<IdSecaoAtributos, boolean> = {
  "obrigatorios-ml": true,
  variacao: true,
  "outros-ml": false,
  locais: true,
};

// Agrupamento só visual: a ordem e o conteúdo do array enviado ao salvar não mudam. Obrigatórios
// vencem precedência — um atributo ao mesmo tempo obrigatório e variante aparece uma vez só.
export function agruparAtributos(atributos: AtributoRow[]): SecaoAtributo[] {
  const jaNasObrigatorias = (a: AtributoRow) => !!a.codigo_atributo_ml && a.obrigatorio;
  const secoes: SecaoAtributo[] = [
    { id: "obrigatorios-ml", titulo: "Obrigatórios do Mercado Livre", atributos: atributos.filter(jaNasObrigatorias) },
    { id: "variacao", titulo: "Variação", atributos: atributos.filter((a) => a.variante && !jaNasObrigatorias(a)) },
    { id: "outros-ml", titulo: "Outros do Mercado Livre", atributos: atributos.filter((a) => !!a.codigo_atributo_ml && !a.obrigatorio && !a.variante) },
    { id: "locais", titulo: "Criados aqui", atributos: atributos.filter((a) => !a.codigo_atributo_ml && !a.variante) },
  ];
  return secoes.filter((secao) => secao.atributos.length > 0);
}

// Mesmo estilo de selo de CartaoVariacao.tsx (Ads/Edicao): só cores por token do tema.
const etiqueta = "inline-flex items-center rounded-md bg-card border border-border px-1.5 py-0.5 text-[11px] font-medium text-foreground";

const contagemOpcoes = (n: number) => (n === 1 ? "1 opção" : `${n} opções`);

// Lista de opções de atributo aberto: centenas de valores do ML somem atrás de um "+N".
const LIMITE_OPCOES_ABERTO = 12;

interface CabecalhoSecaoAtributosProps {
  titulo: string;
  contagem: number;
  aberta: boolean;
  onAlternar: () => void;
}

export function CabecalhoSecaoAtributos({ titulo, contagem, aberta, onAlternar }: CabecalhoSecaoAtributosProps) {
  return (
    <button
      type="button"
      onClick={onAlternar}
      aria-expanded={aberta}
      title={aberta ? "Recolher seção" : "Expandir seção"}
      className="flex items-center gap-2 p-1 -ml-1 rounded text-sm font-semibold text-foreground hover:bg-muted/60 transition-colors"
    >
      <CaretDown size={14} className={`transition-transform flex-shrink-0 ${aberta ? "" : "-rotate-90"}`} />
      <span>{titulo}</span>
      <span className="text-xs font-medium text-muted-foreground">· {contagem}</span>
    </button>
  );
}

interface LinhaAtributoProps {
  indice: number;
  atributo: AtributoRow;
  colapsado: boolean;
  atributosDisponiveis: AtributoModel[];
  unidades: UnidadeModel[];
  valorNovaOpcao: string;
  // A página passa a classe de campo (CLASSE_CAMPO) pra os comboboxes seguirem o padrão do formulário.
  classeCampo: string;
  onAlternarColapsado: () => void;
  onEscolherNome: (val: { id_atributo: number | null; nome_atributo: string; id_unidade: number | null; nome_unidade: string | null }) => void;
  onMudarCampo: <K extends keyof AtributoRow>(campo: K, valor: AtributoRow[K]) => void;
  onEscolherUnidade: (val: { id_unidade: number | null; nome_unidade: string }) => void;
  onRemover: () => void;
  onAdicionarOpcao: () => void;
  onRemoverOpcao: (opcaoRowId: number) => void;
  onMudarNovaOpcao: (valor: string) => void;
}

export default function LinhaAtributo({
  indice,
  atributo,
  colapsado,
  atributosDisponiveis,
  unidades,
  valorNovaOpcao,
  classeCampo,
  onAlternarColapsado,
  onEscolherNome,
  onMudarCampo,
  onEscolherUnidade,
  onRemover,
  onAdicionarOpcao,
  onRemoverOpcao,
  onMudarNovaOpcao,
}: LinhaAtributoProps) {
  // Mostrar de novo tudo depois de expandido não volta a encurtar: quem recolhe e reabre volta aos 12.
  const [opcoesExpandidas, setOpcoesExpandidas] = useState(false);
  const opcoesVisiveis = opcoesExpandidas ? atributo.opcoes : atributo.opcoes.slice(0, LIMITE_OPCOES_ABERTO);
  const opcoesOcultas = atributo.opcoes.length - LIMITE_OPCOES_ABERTO;

  if (colapsado) {
    return (
      <div className="px-4 py-2.5 border border-border rounded-xl bg-muted/40 flex items-center gap-2">
        <button
          type="button"
          onClick={onAlternarColapsado}
          aria-expanded={false}
          title="Expandir"
          className="flex items-center gap-2 p-1 -ml-1 min-w-24 flex-1 rounded text-muted-foreground hover:text-foreground transition-colors"
        >
          <CaretDown size={14} className={`transition-transform flex-shrink-0 ${colapsado ? "-rotate-90" : ""}`} />
          <span className="text-sm font-medium text-foreground truncate">
            {atributo.nome_atributo || "Novo atributo"}
          </span>
        </button>
        <div className="flex items-center justify-end gap-1.5 flex-wrap min-w-0 sm:shrink-0">
          {atributo.codigo_atributo_ml ? (
            <span className={etiqueta}>ML: {atributo.codigo_atributo_ml}</span>
          ) : (
            <span className={etiqueta}>Local</span>
          )}
          {atributo.obrigatorio && <span className={etiqueta}>Obrigatório</span>}
          {atributo.variante && <span className={etiqueta}>Variante</span>}
          {atributo.nome_unidade && <span className={etiqueta}>{atributo.nome_unidade}</span>}
          {atributo.opcoes.length > 0 && <span className={etiqueta}>{contagemOpcoes(atributo.opcoes.length)}</span>}
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={onRemover}
          className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border-destructive/30 flex-shrink-0"
        >
          <Trash size={16} />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-4 border border-border rounded-xl bg-muted/40">
      {/* Linha principal */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
        {/* Nome — combobox */}
        <div className="flex-1 space-y-1.5 min-w-0 w-full sm:w-auto">
          <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1.5">
            <button
              type="button"
              onClick={onAlternarColapsado}
              aria-expanded
              title="Recolher"
              className="p-0.5 -ml-0.5 rounded text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
            >
              <CaretDown size={14} className="transition-transform" />
            </button>
            Atributo {indice + 1}
            {atributo.codigo_atributo_ml ? (
              <span className={`normal-case ${etiqueta}`}>
                ML: {atributo.codigo_atributo_ml}
              </span>
            ) : (
              <span className={`normal-case ${etiqueta}`}>
                Local
              </span>
            )}
          </Label>
          <AtributoCombobox
            value={{ id_atributo: atributo.id_atributo, nome_atributo: atributo.nome_atributo }}
            atributosDisponiveis={atributosDisponiveis}
            onChange={onEscolherNome}
            inputClassName={classeCampo}
          />
        </div>

        {/* Unidade */}
        <div className="space-y-1.5 w-full sm:w-36">
          <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Unidade</Label>
          <UnidadeCombobox
            value={atributo.nome_unidade}
            unidades={unidades}
            onChange={onEscolherUnidade}
            inputClassName={classeCampo}
          />
        </div>

        {/* Checkboxes */}
        <div className="flex gap-4 pb-1.5">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              className="accent-primary w-4 h-4 disabled:opacity-40"
              checked={atributo.variante}
              disabled={!!atributo.codigo_atributo_ml && !atributo.permite_variacao}
              onChange={(e) => onMudarCampo("variante", e.target.checked)}
            />
            <span
              className="text-sm font-medium text-foreground"
              title={
                !!atributo.codigo_atributo_ml && !atributo.permite_variacao
                  ? "O Mercado Livre não aceita variação por este atributo nesta categoria. Marcar assim publicaria os produtos como anúncios soltos, sem virar uma família."
                  : "Atributo que diferencia os produtos de uma mesma família (Cor, Tamanho...)."
              }
            >
              Variante
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              className="accent-primary w-4 h-4"
              checked={atributo.obrigatorio}
              onChange={(e) => onMudarCampo("obrigatorio", e.target.checked)}
            />
            <span className="text-sm font-medium text-foreground">Obrigatório</span>
          </label>
        </div>

        {/* Remover */}
        <Button
          type="button"
          variant="outline"
          onClick={onRemover}
          className="text-destructive hover:text-destructive/80 hover:bg-destructive/10 border-destructive/30 h-[38px] px-3 flex-shrink-0"
        >
          <Trash size={16} />
        </Button>
      </div>

      {/* Opções predefinidas */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide shrink-0 mr-0.5">
          Opções:
        </span>
        {opcoesVisiveis.map((op) => (
          <span
            key={op.rowId}
            className="inline-flex items-center gap-1 bg-primary-soft text-primary-soft-foreground text-xs font-medium px-2 py-0.5 rounded-full"
          >
            {op.valor}
            <button
              type="button"
              onClick={() => onRemoverOpcao(op.rowId)}
              className="hover:text-primary/60 transition-colors"
            >
              <X size={10} />
            </button>
          </span>
        ))}
        {!opcoesExpandidas && opcoesOcultas > 0 && (
          <button
            type="button"
            onClick={() => setOpcoesExpandidas(true)}
            className="text-xs font-medium text-primary hover:text-primary/70 transition-colors"
          >
            +{opcoesOcultas}
          </button>
        )}
        <div className="flex items-center gap-1">
          <input
            type="text"
            placeholder="Nova opção..."
            value={valorNovaOpcao}
            onChange={(e) => onMudarNovaOpcao(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); onAdicionarOpcao(); }
            }}
            className="text-xs border-b border-border bg-transparent outline-none w-28 py-0.5 text-foreground placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={onAdicionarOpcao}
            className="text-primary hover:text-primary/70 transition-colors"
          >
            <Plus size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

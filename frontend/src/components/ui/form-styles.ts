// Estilos de campo de formulário, num lugar só (#63). Antes cada tela tinha a sua cópia de
// `inputBase`, e as que não copiaram (edição de anúncio, campanhas, tabelas de medidas) ficaram
// com campo cinza sobre cinza e outro foco.

// Campo padrão: fundo da página, borda com 3:1 de contraste (#66), que reage ao hover, e anel de
// foco verde.
export const CLASSE_CAMPO =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-2 text-sm font-medium text-foreground outline-none transition-all bg-background hover:border-ring/60 focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-borda-campo placeholder:text-muted-foreground placeholder:font-normal disabled:opacity-60 disabled:cursor-not-allowed";

// Mesma coisa, mais baixo: formulários densos (edição de produto, linhas de tabela).
export const CLASSE_CAMPO_COMPACTO = CLASSE_CAMPO.replace("py-2", "py-1.5");

// Tira as setinhas do input numérico, que só atrapalham em preço e quantidade.
export const SEM_SPINNER =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

// Rótulo acima do campo, para usar no className do <Label>.
export const CLASSE_ROTULO = "text-xs font-semibold text-foreground/70 uppercase tracking-wide";

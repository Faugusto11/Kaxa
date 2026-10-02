// Origem da mercadoria: tabela da NF-e (campo <orig> do ICMS). É dado fiscal que o Faturador do
// Mercado Livre exige para emitir a nota (#61). Opcional no cadastro do produto; obrigatória para
// anunciar.
export const ORIGENS_MERCADORIA: { valor: number; rotulo: string }[] = [
  { valor: 0, rotulo: "0 — Nacional" },
  { valor: 1, rotulo: "1 — Estrangeira, importação direta" },
  { valor: 2, rotulo: "2 — Estrangeira, adquirida no mercado interno" },
  { valor: 3, rotulo: "3 — Nacional, conteúdo de importação acima de 40% e até 70%" },
  { valor: 4, rotulo: "4 — Nacional, processos produtivos básicos" },
  { valor: 5, rotulo: "5 — Nacional, conteúdo de importação até 40%" },
  { valor: 6, rotulo: "6 — Estrangeira, importação direta, sem similar nacional" },
  { valor: 7, rotulo: "7 — Estrangeira, mercado interno, sem similar nacional" },
  { valor: 8, rotulo: "8 — Nacional, conteúdo de importação acima de 70%" },
];

export const rotuloOrigem = (valor: number | null | undefined) =>
  ORIGENS_MERCADORIA.find((o) => o.valor === valor)?.rotulo ?? null;

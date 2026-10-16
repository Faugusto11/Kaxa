// Modo leve: em aparelho fraco, desliga o que é caro de desenhar (animações, desfoque, sombras).
// É automático, pelos mesmos sinais que o próprio navegador manda — não há cálculo de capacidade,
// que erra mais do que acerta (núcleos não dizem velocidade, e Safari/Firefox nem informam memória):
//   - "reduzir movimento" ligado no sistema (Android, iOS, Windows);
//   - economia de dados ligada (navigator.connection.saveData);
//   - 2 GB de memória ou menos (navigator.deviceMemory, só no Chrome).
// O efeito fica todo no CSS, sob `html[data-modo-leve]` (index.css).

type NavegadorComSinais = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

const consultaMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");

const deveUsarModoLeve = () => {
  const nav = navigator as NavegadorComSinais;
  return (
    consultaMovimento.matches ||
    nav.connection?.saveData === true ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 2)
  );
};

const aplicar = () => document.documentElement.toggleAttribute("data-modo-leve", deveUsarModoLeve());

export const iniciarModoLeve = () => {
  aplicar();
  // A opção do sistema pode mudar com o app aberto.
  consultaMovimento.addEventListener("change", aplicar);
};

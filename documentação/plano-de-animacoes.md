# Plano de animações da interface

Plano para dar animação à interface inteira de forma consistente, sem pesar em aparelho fraco e
sem atrasar o trabalho de quem usa o sistema. Discutido em 16/10/2026, issue #65 (o contraste de
cores, levantado na mesma conversa, é a #66). A base de desempenho já
entrou (ver "O que já existe"); as animações em si ainda não foram feitas.

## Objetivo

A interface hoje troca de estado "seca": abas, troca de página e blocos que abrem e fecham mudam
de uma vez. O objetivo é uma experiência fluida e agradável, no nível de um app comercial, com
animações curtas que acompanham o usuário e nunca o fazem esperar.

## Princípios

1. **Curtas.** De 120 a 250 ms. Acima disso a animação passa a ser espera.
2. **Sem animação de saída que segure a tela.** Fechar, navegar e excluir acontecem na hora; só a
   entrada é animada. Animação de saída obriga a manter o elemento montado até ela terminar, e isso
   atrasa o próximo clique.
3. **Só propriedades baratas.** `transform` e `opacity` são desenhadas pela GPU sem recalcular o
   layout. `height`, `max-height`, `width`, `top`/`left` recalculam o layout a cada quadro e são
   evitadas. A exceção são os blocos que abrem e fecham, que usam `grid-template-rows: 0fr → 1fr`
   (anima até a altura real, sem o teto chutado do `max-height`).
4. **Sem cascata em listas.** Linhas que entram uma depois da outra atrasam a leitura; a lista
   inteira entra junta.
5. **Duração e curva centralizadas.** Variáveis no `index.css` (`--duracao-rapida`,
   `--duracao-media`, `--curva`), usadas por todos os componentes. Ajustar o ritmo do sistema
   inteiro é mudar um lugar.
6. **Modo leve vence tudo.** Toda animação nova precisa sumir no modo leve (abaixo) sem quebrar a
   tela. O jeito mais simples é usar só `transition`/`animation` do CSS, que o modo leve já zera.

## O que já existe (16/10/2026)

- **Telas sob demanda.** Cada tela é um arquivo à parte (`React.lazy` em `App.tsx`), baixado só
  quando é aberta. O pacote inicial caiu de 1,18 MB para 331 KB. Depois de um deploy, uma aba
  aberta antes que peça um arquivo que não existe mais recarrega sozinha (`vite:preloadError` em
  `main.tsx`, no máximo uma vez por minuto).
- **Modo leve automático** (`lib/modoLeve.ts` + fim do `index.css`). Liga sozinho quando o
  aparelho dá algum destes sinais:
  - "reduzir movimento" ligado no sistema (Android "Remover animações", iOS "Reduzir movimento",
    Windows "Efeitos de animação");
  - economia de dados ligada (`navigator.connection.saveData`);
  - 2 GB de memória ou menos (`navigator.deviceMemory`, só no Chrome).

  Com ele ligado, `html[data-modo-leve]` zera transições e animações e tira o desfoque de fundo
  dos modais. O spinner continua girando. Não há opção manual: foi decidido que o modo é só
  automático.
- **Navegador sem suporte.** Um script em JavaScript antigo no `index.html` mostra "Navegador não
  suportado" em vez de tela em branco (Kindle, Internet Explorer, celular sem atualização).
- **Imagens das listagens** com `loading="lazy"`: só baixam quando aparecem na tela.

### Por que não medir a capacidade do aparelho

Foi considerado e descartado. `navigator.hardwareConcurrency` conta núcleos, não velocidade (um
celular barato com 8 núcleos lentos passa como forte); `navigator.deviceMemory` não existe no
Safari nem no Firefox; medir FPS gasta processamento justamente no aparelho fraco e não dá número
estável. O Google, quando entrega a versão simples no Kindle, não mede nada: identifica o
navegador pelo User-Agent e serve outra página, montada no servidor. Copiar isso aqui seria
construir uma segunda versão do sistema; os sinais que o navegador manda sozinho resolvem o caso
real.

## Onde entra animação

| Onde | Hoje | Proposta |
|---|---|---|
| Modais, dropdowns, select, tooltip | Fade + zoom de 100 ms (shadcn, `tw-animate-css`) | Passam a usar as variáveis centrais |
| Blocos que abrem e fecham | Sidebar com `max-height`; grupos do modal de tokens sem animação | Todos com `grid-rows`, mesma curva da sidebar, seta girando com `transform` |
| Abas (Financeiro, Configurações, Anúncios) | Troca seca | Indicador que desliza sob a aba ativa e conteúdo com fade curto |
| Troca de página | Seca | Fade de entrada de ~150 ms, sem saída |
| Listas e tabelas carregando | "Carregando..." em texto | Esqueleto no lugar das linhas e entrada com fade, sem cascata |
| Botões e cartões | Só troca de cor | Leve afundar ao clicar (`active:scale-[0.98]`) e realce ao passar o mouse |
| Toasts | Animação própria do `react-hot-toast` | Mantém; só alinhar duração |

## Etapas

Cada etapa num commit, para testar e cortar o que ficar demais antes de seguir.

1. **Base:** variáveis de duração e curva no `index.css`; componentes do shadcn apontando para
   elas.
2. **Blocos que abrem e fecham:** modal de tokens de integração (grupos de áreas) e submenus da
   sidebar, migrando de `max-height` para `grid-rows`.
3. **Abas e troca de página.**
4. **Listas, botões e ajustes finos.**

## Como testar

- Modo leve: no Chrome, DevTools > Rendering > "Emulate CSS media feature
  prefers-reduced-motion: reduce". `document.documentElement.hasAttribute("data-modo-leve")` deve
  dar `true` e nada deve animar, exceto o spinner.
- Aparelho fraco: DevTools > Performance > CPU 6x slowdown. Abrir e fechar os blocos e trocar de
  aba não pode engasgar.
- Fluxo: com as animações ligadas, cadastrar um produto e um anúncio do começo ao fim no mesmo
  ritmo de antes. Se alguma animação fizer esperar, ela está longa demais.

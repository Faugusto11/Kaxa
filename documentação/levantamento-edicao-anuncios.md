# Levantamento — Edição de anúncios (individual e com variações)

> Issue de referência: **#63** (refatoração visual da edição de anúncios para o padrão de
> produtos/famílias/categorias).
>
> Data do levantamento: 2026-10-19. Escopo cobrindo `pages/Ads/AdsEdit.tsx` e
> `components/Ads/Edicao/*`, com comparação contra os padrões de `EditProducts.tsx`,
> `EditFamilie.tsx`, `EditCategorie.tsx` e as regras de design do vault do agente.

---

## 1. Contexto e objetivo

A tela de edição de anúncio existe e funciona, mas foi montada em camadas (primeiro o anúncio
único, depois as variações/famílias) e **não acompanhou a padronização visual** por que passaram
produtos, famílias e categorias. O resultado é:

- informação densa e "largada" (cada variação é um cartão grande empilhado);
- pouco destaque para o que importa (nome, status, preço), e excesso de metadados técnicos;
- afastamento das regras de design que já valem para o resto do app.

Objetivo deste documento: listar os problemas concretos e propor uma direção, servindo de base para
o **protótipo estático** que precede a aplicação no código real.

---

## 2. O que a tela faz hoje

`AdsEdit.tsx` carrega `GET /api/anuncios/:id/detalhe` e edita:

1. **Informações gerais** (`InformacoesGerais.tsx`): nome (`family_name`/título), status e descrição.
   - Em família, o status do anúncio-pai é resumido (contagem de variações por status) e cada
     variação tem status próprio; em anúncio individual, um `<select>` de status.
2. **Variações / preço-estoque-imagens** (`CartaoVariacao.tsx` + `GaleriaVariacao.tsx`):
   - Variações de mesma cor/gênero são agrupadas num cartão com abas por tamanho
     (`variacoes.ts` / `agruparItens`), cada uma com preço, estoque, status (ativo/pausado) e a
     própria galeria de imagens (cada MLB tem galeria própria no ML).
   - Botão "Adicionar variação" abre o painel `AdicionarVariacao.tsx`.
3. Layout atual: `grid lg:grid-cols-[380px_1fr]` com o card de informações gerais **sticky à
   esquerda** e a lista de variações à direita, num único card grande com footer de Salvar/Cancelar.

---

## 3. Regras de design que já valem no projeto (referência)

Do vault `Projeto MM TCC - Agente - Frontend.md`:

- **Contêiner**: sempre `CLASSE_PAGINA` (`lib/layout.ts`, `max-w-7xl`). Nunca `max-w-*` à mão.
- **Botões**: num footer com confirmar + Cancelar agrupados no mesmo lado, o confirmar vem
  **primeiro (esquerda)** e Cancelar por último. Footers com `justify-between` (Cancelar isolado à
  esquerda) são layout separado e permanecem.
- **Selos de estado positivo** e item ativo: `bg-primary-soft text-primary-soft-foreground`.
- **Borda de campo**: `border-borda-campo` (3:1). `border-border` é só divisória.
- **Texto informativo** sem opacidade (`text-muted-foreground/70` é proibido).
- **Modais**: `tamanho` pequeno/médio/grande; nunca `max-w-*` no `className`. Layout:
  header `px-6 pt-6 pb-4 border-b`, body `px-6 py-5`, footer `px-6 py-4 border-t bg-muted`.
- **Campos**: `CLASSE_CAMPO` / `CLASSE_CAMPO_COMPACTO` / `CLASSE_ROTULO` / `SEM_SPINNER`.
- **Navegação**: `BotaoVoltar` / `useVoltar`; estado de listagem na URL; `useConfirmar`; as regras
  de contraste (#66) e o modo leve (animações via `transition`/`animation` em CSS).

Padrão visual das telas de referência (produtos/famílias/categorias), que a #63 quer reproduzir:

- **Cabeçalho de página** com `BotaoVoltar` + título + subtítulo, e ações à direita.
- **Cards** `bg-card rounded-2xl border-[1.5px] border-border overflow-hidden`, divididos em
  **header** (`px-6 py-4 border-b` com título em `text-base font-bold` + subtítulo `text-muted-foreground`),
  **body** (`px-6 py-5`) e **footer** (`px-6 py-4 border-t bg-muted`).
- **Campos** em `grid` responsivo, rótulos com `CLASSE_ROTULO`, badge "opcional" quando é o caso.
- **Header com ícone** em `bg-primary/10` (`EditProducts.tsx`) para identificar a seção.

---

## 4. Problemas identificados (o que está "largado")

### 4.1 Hierarquia visual ruim
- A tela tem **dois níveis de cards** (card "Informações gerais" à esquerda + card gigante de
  variações à direita), mas o card de informações gerais não tem ícone/identidade e o card de
  variações mistura título, contador, botão de adicionar e N cartões internos.
- O preço é o dado mais importante de um anúncio, mas aparece como um campo pequeno e igual a todos
  os outros, dentro de um cartão que também tem fotografias, código MLB e status.

### 4.2 Excesso de informação / metadados técnicos
- Cada cartão de variação exibe **código MLB em fonte monoespaçada** (`codigo_anuncio_item`) sempre,
  e ainda o link "Ver no ML". Para o usuário que opera o ERP, o código é ruído; o que interessa é
  cor/tamanho, preço, estoque e status.
- O painel "Adicionar variação" despeja todos os produtos disponíveis com SKU + estoque + atributos
  concatenados numa única linha `text-[11px]`.

### 4.3 "Preço, estoque e imagens" reutiliza o mesmo card de família
- Para anúncio individual, o mesmo título genérico "Preço, estoque e imagens" e o mesmo card de
  variação ("Item único") aparecem, sem aproveitar o padrão de formulário simples de
  `EditProducts.tsx` (campos diretos em grid).

### 4.4 Contraste e estado
- O "Status" do anúncio individual é um `<select>` cru, sem selo colorido — diferente do resto do
  app, onde status sempre é pill com cor.
- No cabeçalho do card de variação, os atributos **Cor/Gênero** usam um `etiqueta` customizado
  (`bg-card border-border`) em vez dos selos padronizados; e as abas de tamanho têm cor ativa com
  `bg-primary`, misturando dois sistemas visuais.
- A mensagem de "sem estoque" usa `bg-warning`, mas o campo de estoque usa
  `border-warning-foreground/40` (opacidade em borda) — inconsistente com "borda tem categoria
  própria".

### 4.5 Encerrado / sem estoque apagados por opacidade
- O card encerrado usa `bg-muted/40 opacity-70` sobre o conteúdo inteiro, dificultando leitura e
  escondendo o que deveria ser só "estado", não apagamento.

### 4.6 Footer fora do padrão
- O footer atual agrupa **"Salvar alterações" e "Cancelar"** à direita, dentro do card de variações.
  Nos campos de referência, o footer é do **card/formulário** e respeita a ordem confirmar-primeiro.
  Aqui, por estar num card lateral, o botão primário de salvar fica escondido no fim de uma lista
  longa de variações (nem sempre visível sem rolar).

---

## 5. Direção proposta (o que muda)

1. **Unificar em um formulário de card único** no padrão produtos/famílias/categorias:
   - Header de página: `BotaoVoltar`, título e subtítulo (código sobe para aí, discreto e sem roubar
     o palco), e a ação "Ver no ML" à direita.
   - Card com header identificado por ícone, body com as seções, footer com Salvar/Cancelar.

2. **Destacar o que importa**:
   - **Nome** e **status** no topo (status como pill colorida, igual ao resto do app).
   - **Preço e estoque** com destaque (campo maior/valor em negrito); metadados técnicos (cor,
     tamanho, gênero, código MLB) viram selos discretos.

3. **Reduzir ruído**:
   - Código MLB e "Ver no ML" viram um selo/link único e discreto, não linha monoespaçada + link.
   - Descrição/atributos secundários colapsados ou em segundo plano.

4. **Tratar família e individual com a mesma linguagem**, mas sem forçar o card de "Item único"
   quando há item só (anúncio individual vira campos diretos).

5. **Corrigir estados**: encerrado e sem estoque com selo/informação, não com opacidade no bloco
   inteiro.

6. **Conformidade**: todas as bordas de campo com `border-borda-campo`, selos com
   `bg-primary-soft text-primary-soft-foreground`, contraste sem opacidade, footer com confirmar
   primeiro, `CLASSE_PAGINA` e `CLASSE_CAMPO`/`CLASSE_ROTULO`.

---

## 6. O que **não** muda (preservar do projeto atual)

- Fluxo e validações: título obrigatório, preço/quantidade não negativos, variação ativa sem estoque
  barrada, cada variação com ao menos 1 imagem, cada MLB com galeria própria, avisos do ML
  (`mostrarAvisosML`), `possui_venda_anuncio`.
- Lógica de agrupamento de variações por cor+gênero com abas por tamanho (`variacoes.ts`).
- Painel "Adicionar variação" e tabela de medidas (apenas reposicionados/reestilizados, sem mudar
  comportamento).
- Regras de integração com ML (título/Nome, preço com automação, dados fiscais, tabela de medidas).

---

## 7. Entregáveis desta etapa

- **Protótipo estático** (`frontend/prototipo-edicao-anuncio.html`): reprodução fiel dos tokens de
  cor/espaçamento do design system via Tailwind CDN, com os dois cenários (**anúncio individual** e
  **família com variações**). Sem lógica: serve para aprovação visual.
- Este documento.

**Próximo passo após aprovação:** aplicar o desenho aprovado em `AdsEdit.tsx` +
`InformacoesGerais.tsx` + `CartaoVariacao.tsx` + `GaleriaVariacao.tsx`, mantendo o comportamento
descrito na seção 6.
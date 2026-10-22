# Como aplicar o protótipo de edição de anúncio no projeto real

> Protótipo aprovado: `frontend/prototipo-edicao-anuncio.html`
> Issue: **#63** (refatoração visual da edição de anúncios para o padrão de produtos/famílias/categorias)
> Este documento é o guia para **outra IA** aplicar o desenho aprovado ao código React real.

---

## 0. Contexto e arquivos-alvo

O protótipo mostra a tela `/anuncios/editar/:id` em **dois cenários**:

| Cenário | Gatilho no código real | O que mostra |
|---|---|---|
| **Família (com variações)** | `tipo_origem_anuncio === "familia"` (código `FAM-…`) | informações gerais + seção de variações agrupadas por cor, com abas por tamanho |
| **Anúncio individual** | `tipo_origem_anuncio === "produto"` | informações gerais + seção "Anúncio" (produto único) |

Arquivos que serão alterados (todos sob `frontend/src/`):

| Arquivo | Papel atual | Mudança |
|---|---|---|
| `pages/Ads/AdsEdit.tsx` | orquestra a tela | reconstrução do layout (header centralizado, card único, seção individual) |
| `components/Ads/Edicao/InformacoesGerais.tsx` | card esquerdo (nome/status/descrição) | virar **seção** do card único |
| `components/Ads/Edicao/CartaoVariacao.tsx` | cartão de cada grupo de variação | virar cartão **colapsável** (acordeão) |
| `components/Ads/Edicao/GaleriaVariacao.tsx` | galeria de imagens de uma variação | mantido; apenas reposicionado |
| `components/Ads/Edicao/variacoes.ts` | agrupamento/badges/status | **não muda** (lógica) |

**NÃO alterar a lógica** de `AdsEdit.tsx` (validações de `salvar()`, `incorporarNovasVariacoes()`,
`adicionarImagensItem()`, `definirCapaItem()`, etc.), `AdsContext`, `AdicionarVariacao.tsx` ou o
backend. A mudança é **apenas visual/estrutural**.

---

## 1. Regras de design que valem para a aplicação (obrigatórias)

Ler antes de codar — vem do vault `Projeto MM TCC - Agente - Frontend.md` e já estão no repo:

- **Contêiner de página**: `CLASSE_PAGINA` (`lib/layout.ts`). Nunca `max-w-*` à mão.
- **Cards**: `bg-card rounded-2xl border-[1.5px] border-border overflow-hidden`, com header
  `px-6 py-4 border-b`, body `px-6 py-5`, footer `px-6 py-4 border-t bg-muted`.
- **Campos**: `CLASSE_CAMPO` / `CLASSE_CAMPO_COMPACTO` / `CLASSE_ROTULO` / `SEM_SPINNER`
  (`components/ui/form-styles.ts`). Borda de campo é `border-borda-campo` (nunca `border-border`).
- **Selos positivos** (Ativo): `bg-primary-soft text-primary-soft-foreground`. Pausado:
  `bg-warning text-warning-foreground`. Encerrado/informativo: `bg-muted text-muted-foreground`.
- **Select segmentado**: usar `components/ui/seletor-segmentado.tsx` (nunca cópia local).
- **Botão confirmar**: no footer com confirmar + Cancelar do mesmo lado, confirmar vem
  **primeiro (esquerda)** e Cancelar por último.
- **Voltar**: `components/BotaoVoltar.tsx` + `lib/useVoltar.ts`.
- **Sem opacidade em texto** (`text-muted-foreground/70` é proibido); sem `bg-…/15` para selos.
- **Animações** devem ser `transition`/`animation` em CSS (soma no modo leve; ver `lib/modoLeve.ts`).
- **CUIDADO**: botão dentro de botão é inválido — nos cartões de variação, o **chevron** é o único
  `<button>` de colapsar; as **abas de tamanho** são `<button>`s separados (não aninhados).

---

## 2. Mapeamento: protótipo (HTML/CSS) → projeto real (React/Tailwind/shaden)

### 2.1 Estrutura geral — `AdsEdit.tsx`

O protótipo usa **um card único** com header/body/footer, em vez dos dois cards em grid
(`grid-cols-[380px_1fr]`) atuais. Substituir todo o `<div className="grid …">…</div>` (linhas
265–355 atuais) por um card único:

```
<div className={CLASSE_PAGINA} onChangeCapture={() => setDirty(true)}>
  <input type="file" … />            ← mantém o input de imagem escondido (igual hoje)

  <header>…BotaoVoltar + título centralizado + "Ver no ML"…</header>

  <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
    <div className="px-6 py-4 border-b border-border flex items-center gap-2.5">
      <div className="rounded-lg bg-primary/10 p-1.5"><Megaphone …/></div>
      <div>
        <div className="text-base font-bold">Editar anúncio</div>
        <div className="text-sm text-muted-foreground">…subtítulo conforme cenário…</div>
      </div>
    </div>

    <div className="px-6 py-5 space-y-6">
      <InformacoesGerais … />        ← agora sem card próprio (ver 2.2)
      <Separator />
      {ehFamilia ? <SecaoVariacoes …/> : <SecaoIndividual …/>}
    </div>

    <div className="px-6 py-4 border-t border-border bg-muted flex items-center justify-end gap-3">
      <Button onClick={salvar}>…Salvar…</Button>   ← confirmar PRIMEIRO
      <Button variant="outline" onClick={voltar}>Cancelar</Button>
    </div>
  </div>
</div>
```

### 2.2 Header da página (título centralizado)

- Mapear `.page-head` (grid `1fr auto 1fr`) para:
  ```
  <header className="mb-6 md:mb-8 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
    <div className="md:justify-self-start"><BotaoVoltar rotaReserva="/anuncios" /></div>
    <div className="md:justify-self-center text-center md:text-center">…título + meta…</div>
    <div className="md:justify-self-end">…botão Ver no ML…</div>
  </header>
  ```
- Título: `text-lg font-semibold text-foreground truncate`; meta: `text-xs text-muted-foreground`
  com código `font-mono` + `<span>·</span>` + contagem/`MLB`.
- "Ver no ML": `<Button variant="outline" asChild><a href={permalink} …/></Button>`
  (o mesmo botão que já existe hoje, só reposicionado).

### 2.3 `InformacoesGerais.tsx` — de card → seção

Hoje ele retorna um `<div className="bg-card rounded-2xl border …">` com header próprio. Msnudar
para uma **seção sem card** (o card externo já existe):

```
<section className="space-y-4">
  <h2 className="text-sm font-bold uppercase tracking-wide">Informações gerais</h2>
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    <div className="md:col-span-2 space-y-1.5">
      <Label className={CLASSE_ROTULO}>Nome <span className="text-destructive">*</span></Label>
      <input className={CLASSE_CAMPO} … maxLength={60} />
      <p className="text-xs text-muted-foreground flex items-center justify-between gap-3">
        <span>{titulo.length}/60 caracteres</span>
        <span>Sem cor nem tamanho — o Mercado Livre acrescenta.</span>
      </p>
    </div>
    <div className="space-y-1.5"> …Status… </div>
  </div>
  <div className="space-y-1.5"> …Descrição… </div>
</section>
```

Mudanças de comportamento vs. o atual `InformacoesGerais`:
- **Família**: status continua o resumo em pills (`bg-primary-soft …` para ativas,
  `bg-warning …` para pausadas) — **igual ao que já faz** (`resumoStatusItens`), só que fora de
  card.
- **Individual**: status vira um `<select className={CLASSE_CAMPO}>` (Ativo/Pausado/Encerrado) —
  **isto já é o comportamento atual**; preservar.
- A dica do campo Nome **muda conforme o cenário** (que hoje está fixa):
  - família → `Sem cor nem tamanho — o Mercado Livre acrescenta.`
  - individual → `Bloqueado após a primeira venda (regra do Mercado Livre).`
    (usar `anuncio.possui_venda_anuncio` para decidir se mostra isso e/ou o `maxLength`/disabled já
    existentes no fluxo real — não inventar regra nova; apenas ajustar a dica).

### 2.4 Seção de variações (família) — o acordeão

Mapear `.variacao` + `.toggle-chev` + `.variacao-colapso` para o `CartaoVariacao.tsx`.

Chaves de implementação:
1. Estado de colapso por grupo: um `useState<Record<string, boolean>>` (chave = chave do grupo) em
   `AdsEdit.tsx`, passado por prop para `CartaoVariacao` (ex.: `colapsado` + `onToggle`). NÃO usar
   estado local solto dentro de cada cartão sem controle do pai, para não perder ao trocar de aba.
2. Estrutura do cartão:
   ```
   <div className="rounded-xl border-[1.5px] border-border overflow-hidden bg-card">
     {/* cabeçalho: chevron + badges de cor/gênero + resumo + abas de tamanho */}
     <div className="bg-muted/50 border-b border-border px-4 py-2.5 space-y-2">
       <div className="flex items-center justify-between gap-3 flex-wrap">
         <div className="flex items-center gap-2 flex-wrap min-w-0">
           <button type="button" onClick={onToggle} title="Recolher / expandir"
             className="p-0.5 text-muted-foreground hover:text-foreground transition-transform
                        ${colapsado ? '-rotate-90' : ''}">  ← chevron (ícone CaretDown)
           </button>
           <span className="…pill Cor…" />
           <span className="…pill Gênero…" />
         </div>
         <span className="text-xs text-muted-foreground truncate max-w-64">resumo</span>
       </div>
       {/* abas de tamanho — botões SEPARADOS do chevron */}
       <div className="flex flex-wrap gap-1"> …abas por tamanho… </div>
     </div>
     {/* corpo recolhível */}
     <div className={`overflow-hidden transition-[max-height] ${colapsado ? 'max-h-0' : ''}`}>
       …corpo atual do CartaoVariacao (item-row, preço, estoque, galeria)…
     </div>
   </div>
   ```
3. Resumo do cabeçalho (`.toggle-resumo`): derivar dos itens do grupo — ex.:
   `` `${grupoItens.length} tamanhos · a partir de ${formatarPreco(menorPreco)}` ``. Para grupo
   sem tamanhos (item único legado) ou encerrado: `Encerrado` / nome do item. Manter simples e
   informativo (o protótipo só exige coerência, não uma fórmula exata).
4. **Abas de tamanho continuam exatamente como hoje** (`onTrocarAba` + `abaAtiva`), apenas:
   - ativa usa `bg-primary-soft text-primary-soft-foreground border-transparent`;
   - inativas `bg-card text-muted-foreground border-border`;
   - bolinha de status (`.dot`) mantém `STATUS_DOT_CLASSE` (já existe em `variacoes.ts`).
5. **Comportamento ao trocar de aba**: ao clicar numa aba, garantir que o grupo está expandido
   (`onTrocarAba` também limpa `colapsado` daquele grupo).
6. Variações **encerradas já começam recolhidas** (regra do protótipo): inicializar o estado de
   colapso com `colapsado = true` quando `status_anuncio_item === "encerrado"`.

### 2.5 Seção individual — novo componente/bloco

Substituir o antigo card "Preço, estoque e imagens" (com o `CartaoVariacao` de item único) por
uma **seção sem cartão de variação**. No protótipo (`.secao-individual`) os elementos são:

1. **Bloco informativo "Produto vinculado"** (`.info-bloco`):
   ```
   <div className="flex items-center justify-between gap-3 border-[1.5px] border-border rounded-xl px-4 py-3 bg-background">
     <div className="flex items-center gap-3">
       <div className="rounded-lg bg-primary/10 p-1.5"><Package …/></div>
       <div>
         <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Produto vinculado</p>
         <p className="text-sm font-semibold">…nome do produto…</p>
         <p className="text-xs text-muted-foreground font-mono">SKU …</p>
       </div>
     </div>
     <Link to={`/produtos/view/${id}`} className="text-xs text-primary hover:underline">Ver produto</Link>
   </div>
   ```
   > **Decisão de dados**: o anúncio individual real vem de `tipo_origem_anuncio === "produto"`.
   > O detalhe de anúncio traz `id_produto`? O modelo atual `AnuncioDetalheModel` **não** expõe id
   > do produto — confirmar no backend/`GET /api/anuncios/:id/detalhe` se o vínculo está disponível;
   > se não estiver, usar o que `itens[0]` já oferece (`nome_anuncio_item`, `codigo_anuncio_item`)
   > e omitir a linha de SKU, sem inventar campo novo.

2. **Preço/estoque/código** (`.grid-3`), reutilizando os handlers atuais:
   - Preço → `<input className={`${CLASSE_CAMPO_COMPACTO} ${SEM_SPINNER} text-right font-semibold`}>`
     (prefixo `R$` pode ser um `<span>` absoluto como em `EditProducts.tsx`).
   - Estoque → idem.
   - Código MLB → `<input className={`${CLASSE_CAMPO_COMPACTO} font-mono text-muted-foreground`} readOnly>`
     + link "Ver no Mercado Livre" (`permalink_anuncio_item`).
   - **Handler**: usar `atualizarItem(itens[0].id_anuncio_item, …)`, que já existe.
3. **Imagens** → `GaleriaVariacao` com `rotulo` vazio, chamando `onAdicionarImagem(itens[0].id_anuncio_item)`.

### 2.6 Galeria — `GaleriaVariacao.tsx`

Manter como está. No protótipo os quadrados são `3rem` (`w-12`), a capa tem `border-primary` e o
"adicionar" é tracejado. O componente real já usa `grid-cols-4 sm:grid-cols-6 aspect-square`,
`border-primary` na capa e `.foto.add` (dashed). **Não precisa recriar** — apenas confirmar que usa
`border-borda-campo` (não `border-border`) no hover do "adicionar" se quiser fidelidade total.

---

## 3. Tokens do protótipo → classes Tailwind do projeto

| Protótipo (CSS var) | Tailwind no projeto |
|---|---|
| `var(--primary-soft)` / `-foreground` | `bg-primary-soft text-primary-soft-foreground` |
| `var(--warning)` / `-foreground` | `bg-warning text-warning-foreground` |
| `var(--muted)` / `-foreground` | `bg-muted text-muted-foreground` |
| `var(--borda-campo)` | `border-borda-campo` |
| `var(--border)` (divisória) | `border-border` |
| `color-mix(primary 10%, transparent)` | `bg-primary/10` |
| `.campo` / `.campo-compacto` | `CLASSE_CAMPO` / `CLASSE_CAMPO_COMPACTO` |
| `.rotulo` | `CLASSE_ROTULO` (`text-xs font-semibold text-foreground/70 uppercase tracking-wide`) |
| `.btn-primario` | `<Button>` (default) |
| `.btn-outline` | `<Button variant="outline">` |
| `.mini-seletor` (status da variação) | `components/ui/seletor-segmentado.tsx` (tamanho "pequeno") — **já é o que o `CartaoVariacao` usa** |
| `.aba-tam` ativa | o próprio padrão já usado em `CartaoVariacao`, trocando a cor da ativa para `bg-primary-soft text-primary-soft-foreground` |
| `.variacao-colapso` | `overflow-hidden` + `max-h-0` quando colapsado (ou `transition-[max-height]`) |

---

## 4. Ordem de implementação sugerida

1. Refatorar `AdsEdit.tsx` para o card único + header centralizado (mantendo os handlers).
2. Transformar `InformacoesGerais.tsx` em seção + dica de nome por cenário + select de status no
   individual (já existe) e pills no família (já existe).
3. Adicionar estado de colapso em `AdsEdit.tsx` e adaptar `CartaoVariacao.tsx` para acordeão:
   chevron (botão próprio) no cabeçalho, corpo com `max-h` animado, abas de tamanho intactas.
4. Criar o bloco individual (produto vinculado + preço/estoque/código + galeria) — reusando
   `GaleriaVariacao` e `atualizarItem`.
5. Rodar `lint` e `build`; conferir modo leve, contraste (#66) e regra de ordem de botões.

---

## 5. Checklist de conformidade (validar antes de entregar)

- [ ] `CLASSE_PAGINA` no contêiner; sem `max-w-*` à mão.
- [ ] Card único `bg-card rounded-2xl border-[1.5px] border-border overflow-hidden`.
- [ ] Footer: `Salvar alterações` (primeiro) + `Cancelar` (depois), na faixa `bg-muted`.
- [ ] Campos usam `CLASSE_CAMPO`/`CLASSE_CAMPO_COMPACTO` (borda `border-borda-campo`).
- [ ] Selos/seltores: `primary-soft` (ativo), `warning` (pausado), `muted` (encerrado). Sem opacidade.
- [ ] `SeletorSegmentado` continua sendo usado para o status da variação (não virou botão solto).
- [ ] Sem `<button>` aninhado em `<button>` (chevron e abas são irmãos).
- [ ] `BotaoVoltar` / `useVoltar` mantidos; `mostrarAvisosML` e `useConfirmar` intactos.
- [ ] `AdicionarVariacao.tsx` e `GaleriaVariacao.tsx` continuam funcionando (apenas reposicionados).
- [ ] Validações de `salvar()` e `incorporarNovasVariacoes()` intocadas.

---

## 6. Referências de apoio no repo

- `documentação/levantamento-edicao-anuncios.md` — levantamento original (problemas e direção).
- `frontend/src/components/Ads/Edicao/variacoes.ts` — lógica de agrupamento/badges/status (não muda).
- `frontend/src/pages/Products/EditProducts.tsx` — padrão de formulário/card a seguir.
- `frontend/src/pages/Categories/EditCategorie.tsx` e `Families/EditFamilie.tsx` — padrão de header/footer.
- `frontend/src/components/ui/form-styles.ts`, `seletor-segmentado.tsx`, `button.tsx` — primitivas.
- `frontend/src/index.css` — tokens de cor (`primary-soft`, `warning`, `borda-campo`, etc.).
- `frontend/src/lib/layout.ts` (`CLASSE_PAGINA`), `lib/useVoltar.ts`, `components/BotaoVoltar.tsx`.
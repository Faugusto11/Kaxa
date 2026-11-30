# Mercado Livre API — Regras e uso

Documento de referência geral da integração com a API do Mercado Livre. Reúne as regras da API que
o código precisa respeitar e como cada uma está (ou não está) implementada aqui.

> **Como esta documentação é obtida.** As páginas oficiais (`developers.mercadolivre.com.br`,
> `developers.mercadolibre.com.ar`, `global-selling.mercadolibre.com`) ficam atrás de proteção
> anti-bot da Cloudflare e devolvem **HTTP 403** para `WebFetch` e `curl`. Confirmado novamente em
> 28/08/2026. **Busca na web funciona**: o conteúdo dessas páginas está indexado e pode ser
> consultado por `WebSearch`, de preferência restringindo aos domínios oficiais. Esse é o caminho
> a usar quando for preciso conferir a doc.
>
> Portanto este arquivo é um resumo compilado, não um dump literal. Quando houver dúvida sobre o
> comportamento atual, valide contra a API com um token válido antes de confiar neste resumo.

---

## 1. Endpoints que existem por item

Sondagem por código HTTP em 28/08/2026 (403 = rota existe e exige token; 404 = rota não existe):

| Sub-recurso de `/items/{id}` | Existe? |
| --- | --- |
| `/description` | sim |
| `/available_upgrades` | sim |
| `/available_listing_types` | sim |
| `/restrictions` | **não** |
| `/modifiable_fields` | **não** |
| `/allowed_updates` | **não** |
| `/editable_fields` | **não** |
| `/settings`, `/actions`, `/sale_terms` | **não** |

**Não existe endpoint que informe quais campos são editáveis em um anúncio específico.** As regras
de bloqueio são documentação em prosa, não dado consultável. Por isso elas precisam estar
codificadas aqui — é o que faz `anuncioPossuiVenda()` em `backend/src/services/anuncios.ts`.

---

## 2. O que pode ser alterado via `PUT /items/{id}`

**Sempre editável (item ativo):** `available_quantity`, `price`, `video`, `pictures`,
`description`, `shipping`.

**Atributos que são de cada variação (`variation_attribute`).** O `GTIN` e as medidas da
embalagem (`SELLER_PACKAGE_*`) são da variação, não do anúncio: cada MLB tem o seu. Editar o de um
membro não pode mexer no do outro — no ML e no cadastro do produto. O `SIZE_GRID_ROW_ID` também é
da variação (a linha da tabela de medidas, uma por tamanho). Já `SIZE_GRID_ID` (a tabela) é do
anúncio inteiro, e `MAIN_COLOR`, `FILTRABLE_SIZE`, `PACKAGE_*` e `SELLER_SKU` são geridos pelo ML
(`read_only` / `hidden`).

**`attributes` (21/10/2026, testado na conta real).** O `PUT /items/{id}` aceita a ficha do
anúncio: trocou-se o `MAIN_MATERIAL` de um item User Product e o ML aplicou a mudança, mantendo o
item **na mesma família** (`family_id` inalterado) e o título como estava. O que se envia é o
conjunto de atributos: mandando só o que mudou, os outros continuam no anúncio (verificado item a
item depois do `PUT`). Enviar o conjunto inteiro também foi aceito — o ML não recusou nenhum
atributo do item, nem os que ele gerencia (`IS_*`, `FILTRABLE_SIZE`, `SIZE_GRID_*`).

**Aviso do ML ao mandar `attributes`:** a resposta vem com
`Attribute [AGE_GROUP] to be added with values [(6725189,null)]`. O `AGE_GROUP` (Idade) é
`read_only` e `hidden` na ficha da categoria: o vendedor não o pode mandar, e o ML o gerencia
sozinho — o aviso aparece em todo `PUT` com `attributes` e não é recusa. Anúncios publicados pelo
sistema (21/10/2026) não têm o atributo: o ML só o traz em anúncios mais antigos, de outra origem.

**Bloqueado quando o item tem vendas (`sold_quantity > 0`):** `title`, `condition`, `buying_mode`.

**Outras restrições:**

- `listing_type` só pode ser alterado **uma vez**.
- Item vinculado a produto de catálogo (`catalog_listing: true`) **não permite trocar a categoria**,
  que pertence ao produto do catálogo.
- Atributos marcados como `read_only` não podem ser enviados nem alterados pelo vendedor.
- O ML exige enviar **todos** os ids de variação no array `variations`; variações ausentes do array
  são **removidas** do anúncio.

**Implementado no projeto:**

- Venda no anúncio: `anuncioPossuiVenda()` verifica `sold_quantity` (raiz, por variação e por MLB
  membro em anúncio de família) e o resultado volta em `possui_venda_anuncio`, no
  `GET /api/anuncios/:id/detalhe`. É **informativo**: quem recusa alteração depois da venda é o
  próprio ML (no `title`, `condition` e `buying_mode`); o `family_name` — que é o que a tela edita —
  o ML aceita mesmo com venda (21/10/2026). Detalhes em
  `titulo-anuncio-limite-e-bloqueio-apos-venda.md`.
- Atributos `read_only` nunca entram no sistema: o filtro de importação em
  `backend/src/controllers/categorias.ts` já exclui `hidden` e `read_only`.
- Array completo de variações: tratado no `editarAnuncio`, com comentário no ponto.
- Ficha do anúncio depois de publicado: `editarAnuncio()` monta os `attributes` a partir do
  cadastro do produto (os mesmos de `criarAnuncioProduto()`/`criarAnuncioFamilia()`: atributos do
  produto, medidas da embalagem e GTIN) e manda **só o que mudou** — a comparação é com o multiget
  dos membros, no espírito de `galeriaMudou()`. Antes de mandar roda
  `validarAtributosComunsFamilia()`: atributo fixo diferente entre os produtos é o que separa a
  família no ML (foi o que aconteceu com o #453). A tela de edição mostra o cartão "Dados do
  Produto" (mesmo componente da tela de criação) e o botão "Dados fiscais" abre o modal que já
  existia.

**Não implementado** (o sistema não expõe essas operações hoje, então não há risco imediato):
alteração de `listing_type` e troca de categoria em item de catálogo.

---

## 2.1. Encerrar e excluir — duas chamadas, nessa ordem

Não existe `DELETE /items/{id}`. Encerrar e excluir são dois `PUT` no mesmo endpoint, e a ordem é
obrigatória: um item **ativo ou pausado não aceita `deleted`**.

```bash
# 1) encerrar
PUT /items/{ITEM_ID}   { "status": "closed" }

# 2) excluir (só depois do passo 1)
PUT /items/{ITEM_ID}   { "deleted": "true" }
```

**Regras que valem lembrar:**

- **`closed` não volta atrás.** Item encerrado não pode ser reativado, só republicado (*relist*),
  o que gera outro MLB. `paused` é o status reversível.
- **A exclusão é definitiva** e, segundo a própria documentação, raramente necessária: o ML
  descarta itens encerrados sozinho depois de um tempo.
- **Item excluído continua respondendo ao `GET`**, com `status: "closed"` e `"deleted"` dentro de
  `sub_status`. É a única forma de distinguir "encerrado" de "apagado". Depois do descarte definitivo
  ele deixa de voltar no multiget.
- **`409 item optimistic locking error`** no passo 2 significa que o encerramento ainda não
  propagou. A documentação manda esperar alguns segundos e repetir.

**Implementado no projeto:**

- `STATUS_LOCAL_PARA_ML` (`services/anuncios.ts`) mapeia `encerrado → "closed"`;
  `alterarStatusAnuncio()` envia o `PUT` por MLB — em família, membro a membro, com falha isolada e
  status do pai refletindo o resultado real, nunca o solicitado.
- `excluirAnuncioMercadoLivre()` (`utils/mercadoLivre.ts`) faz o passo 2, com retentativa no 409 e
  tratando 404 como sucesso (item já descartado pelo ML).
- `excluirAnuncio()` (`services/anuncios.ts`) recusa anúncio `ativo`/`pausado` com a mesma exigência
  da API, apaga no ML **antes** do banco (um erro lá deixa o registro local de pé para repetir) e só
  então remove localmente. Rascunho nunca publicado não tem MLB e sai só do banco.
- **Anúncio com venda registrada sai do ML e é arquivado (21/10/2026).** `venda_item.id_anuncio_item`
  aponta para `anuncio_item` com `on delete restrict` (kanzas-bd.sql): apagar o anúncio cascadaria
  os itens e soltaria a venda — que o relatório financeiro e a deduplicação do sync
  (`uk_venda_item_venda_anuncio_item`) precisam amarrada. E o delete local "à força" não adianta:
  `sincronizarVendasML()` reprocessa pedido já gravado (upsert por `cod_venda`), não acharia o
  anúncio, o reimportaria encerrado via `importarAnuncioVendidoML()` e, ao recriar a venda, o guard
  `baixa_estoque_aplicada_venda` nasceria falso — baixando o estoque de novo. Por isso, com venda,
  `excluirAnuncio()` apaga apenas no ML e marca `arquivado_anuncio = true`: o registro some da
  listagem (filtre `where a.arquivado_anuncio = false`) e o que dele resta aparece só no
  financeiro, amarrado à(s) venda(s). `DELETE /api/anuncios/:id` devolve `arquivadoLocal` e
  `vendas` para a tela avisar, e `removerAnuncioExcluidoNoML()` cumpre o mesmo papel no webhook
  (membro de família com venda num grupo vivo nem arquiva — os irmãos seguem sendo anúncios; o pai
  só é arquivado quando sairia inteiro).
- A UI (`Ads.tsx`) espelha a ordem: "Excluir" só aparece em anúncio `encerrado`; qualquer outro
  status vê "Encerrar". Encerrado nunca recebe "Ativar", porque o ML recusaria.
- `sub_status` foi acrescentado aos `attributes` do multiget para que
  `removerAnuncioExcluidoNoML()` reconheça o item apagado — ver seção 11.

---

## 3. Automação de preços — resposta 200 que não aplica o preço

Regra em vigor desde **18/03/2026**. Quando o anúncio tem **automação de preços ativa**:

| Requisição | Resposta do ML |
| --- | --- |
| `PUT /items/{id}` com **apenas** `price` | **400 Bad Request** |
| `PUT /items/{id}` com `price` **junto de outros campos** | **200 OK**, o preço é **ignorado**, e vem um `warning` na resposta |

Esta é a regra mais perigosa da lista, porque o caminho de falha é um **sucesso aparente**.

**Implementado no projeto:**

- Do **400** o código está livre por construção: nos três caminhos do `editarAnuncio` (item único,
  família e variações) `price` sempre viaja junto de `available_quantity`. Nunca mandamos preço
  sozinho. Se algum código futuro mandar, esta é a causa do 400.
- Do **200 com preço ignorado** o tratamento é explícito:
  - `extrairAvisosMercadoLivre()` em `backend/src/utils/mercadoLivre.ts` lê os warnings da resposta.
    A leitura é tolerante de propósito (aceita string solta ou objeto com `message`/`text`/`cause`,
    em `warnings` ou `warning`), porque o formato do array não é documentado de forma estável. O que
    não for reconhecido é serializado, para nunca sumir com um aviso.
  - `isAvisoDePrecoNaoAplicado()` marca qualquer aviso que mencione preço. A checagem é
    deliberadamente ampla: errar desconfiando do preço custa uma mensagem a mais; errar confiando
    grava no banco um valor que o ML recusou.
  - Quando há aviso de preço, `persistirEdicaoLocal(..., ignorarPreco = true)` **não regrava o preço
    local**. É isso que impede o banco de divergir do ML — e é o que protege o cálculo de lucro do
    módulo financeiro (issues #25/#26), que lê `valor_venda_anuncio_item`.
  - Os avisos sobem no JSON de `PUT /api/anuncios/:id` e `PATCH /api/anuncios/:id/status` no campo
    `avisos`, e viram toasts em `AdsEdit.tsx` e `Ads.tsx`.
  - **Lista de avisos ignorados** (`AVISOS_ML_IGNORADOS`, no mesmo util): avisos que a conta sempre
    vai receber e que não pedem decisão nenhuma são descartados antes de virar toast. Hoje tem um
    só: **`User has not mode me1`**, visto em 22/09/2026 ao reativar um anúncio. `me1` é o Mercado
    Envios 1, em que o vendedor usa a própria conta de transportadora; a Modamym não tem a
    modalidade e não pretende ter, então o ML repete o aviso a cada reativação — o envio segue no
    modo que a conta tem. Aparece ao **despausar** porque o ML só reavalia o envio quando o item
    volta a ficar ativo. Só entra nessa lista aviso que seja ruído permanente: um toast que ninguém
    precisa ler ensina a ignorar os que importam (preço recusado, item não atualizado). O parente
    `shipping.lost_me1_by_user`, citado na seção 6, **não** foi incluído — não foi visto em
    resposta de `PUT`, só como causa de warning do `/items/validate`.
    **Atualização 06/10/2026:** nos logs do servidor, a validação do cadastro (`/items/validate`)
    devolveu os dois juntos — `shipping.lost_me1_by_user` ("User has not mode me1") e
    `shipping.me2_adoption_mandatory` ("ME2 adoption is mandatory for the user"). Ambos são ruído
    permanente da conta; `me2 adoption is mandatory` entrou na lista e `validarAnuncioMercadoLivre`
    passou a aplicar o filtro (antes o cadastro mostrava os avisos crus).

> **Verificação pendente.** O formato exato do array de warnings não pôde ser confirmado contra a
> API — não havia token disponível na hora da implementação. O parser foi escrito tolerante por
> causa disso. Na primeira edição de um anúncio com automação de preços ativa, confira o log e,
> se o formato real for diferente, ajuste `normalizarAviso()`.

---

## 4. Mensagens de erro não são localizadas

A API **não** traduz mensagens de erro. Verificado contra o token de produção em 24/08/2026:
`/pictures/items/upload` responde **sempre em espanhol** e `/items/validate` **sempre em inglês**,
com ou sem `Accept-Language` (`pt-BR`, `pt_BR` e `en-US` devolvem texto idêntico). Não existe
header, query param ou `site_id` que mude isso.

Por isso a tradução das mensagens conhecidas é feita localmente em `traduzirMensagemErroML()`
(`backend/src/utils/mercadoLivre.ts`), preservando os números que o ML calcula (ex.: as dimensões
da imagem depois do corte de bordas brancas). Mensagem desconhecida volta no original, para nunca
esconder do usuário o motivo real da recusa.

---

## 5. Imagens

- Limites: até 10MB, JPG/JPEG/PNG, **mínimo 500px** em um dos lados.
- Os 500px são medidos **depois** que o ML remove as bordas brancas. Uma imagem de 500x500 com
  moldura branca é recusada pelo tamanho pós-corte.
- Na **edição** de item ativo, fotos já hospedadas no ML devem ser referenciadas pelo `id` extraído
  da URL `mlstatic`, **não** por `source`. Reenviar uma foto existente como `source` faz o ML
  recusar com "Cannot update item". Só uploads novos vão como `source`.
- O ML substitui o **array inteiro** de `pictures`; a primeira é a capa.
- **O id da foto inclui o sufixo de data.** Na URL
  `https://http2.mlstatic.com/D_686561-MLB112283825903_052026-O.webp` o id é
  `686561-MLB112283825903_052026`, e não o `686561-MLB112283825903` que salta aos olhos. Um regex
  que parasse no fim dos dígitos produzia um id que o ML não reconhece, e o `PUT` voltava com
  `Invalid pictures.id` seguido de `Picture id ... does not exist` — mesmo numa edição que só
  mudava o estoque. Corrigido em 22/09/2026 em `extrairIdPictureML()`, conferido contra
  `GET /items/MLB4713394939`, cujo `pictures[].id` traz o sufixo. A URL tem a forma
  `D_<prefixo?><id>-<tamanho>.<ext>`, com prefixo (`NQ_NP_`, `NQ_NP_2X_`) só em miniatura e tamanho
  numa letra (`O` original, `I`, `V`).
- **Só se manda `pictures` quando a galeria mudou.** A tela envia a galeria inteira em toda edição,
  inclusive quando o usuário só mexeu no estoque. Como o ML substitui o array inteiro, reenviar
  sem necessidade sobrescreveria com a cópia local uma foto trocada no ML e ainda não sincronizada
  aqui — e expunha a edição a recusas de id sem relação com o que se quis mudar. `galeriaMudou()`
  compara URLs e ordem com o que está no banco antes de incluir o campo no payload.

**Galeria é por item, não por anúncio.** No modelo User Products cada MLB (cada variação/membro de
família) tem seu próprio `pictures` — o anúncio-pai em si não tem imagens, é só um agrupamento
local (`FAM-{family_id}`) sem contrapartida direta no ML. Corrigido em 31/08/2026: até então
`buscarAnuncioDetalhe()` unia as fotos de todos os itens numa lista só (deduplicada por URL) e
`persistirEdicaoLocal()` só sabia gravar num "item primário" — então editar imagem de uma família
não tinha como funcionar direito, e a tela mostrava a foto de uma variação como se fosse de todas.
Agora `AnuncioItem.imagens` é por item, e `editarAnuncio()` manda o `pictures` de cada membro no
PUT desse membro especificamente (`montarPicturesML()` em `services/anuncios.ts`).

Exceção: item com **variação nativa do ML** (formato antigo, `codigo_anuncio_item` tipo
`{MLB}-VAR-{id}`, ver `persistirAnuncioComVariacoes`) é um único MLB com sub-variações — as fotos
são do MLB inteiro, fisicamente compartilhadas entre as variações, não por variação. `editarAnuncio`
detecta esse caso (`temVariacoes`) e manda a galeria enviada por qualquer uma das variações como
`pictures` no nível raiz do anúncio, depois replica o mesmo conteúdo pra todos os itens locais.

---

## 6. Validação sem publicar

`POST /items/validate` aceita o mesmo payload de `POST /items` e responde `204` se passaria ou `400`
com a lista de erros, **sem criar nada**. Serve para homologar a criação de anúncio.

Limites: valida **só a criação**. Não existe dry-run para `PUT /items/{id}` nem para mudança de
status — esses exigem um MLB real. Para homologar edição/pausa sem sujar a conta de produção, o
caminho é o usuário de teste (`POST /users/test_user`).

**GTIN obrigatório sem tag `required` (06/10/2026).** Em Perfumes (`MLB6284`) a publicação reprovava
com `The attributes [GTIN] are required for category`, mas a ficha marca o `GTIN` como
`conditional_required` (não `required`), então ele nunca era importado como atributo da categoria. A
exigência é "o código **ou** o motivo de não ter": `EMPTY_GTIN_REASON` (oculto na ficha, valores como
"O produto não tem código cadastrado"). `buscarRegraGtinML()`/`atributosGtinML()` em
`services/anuncios.ts` mandam `gtin_produto` quando o dígito verificador confere e, senão, o motivo
— só nas categorias cuja ficha tem o GTIN obrigatório. Mesmo padrão do `SIZE_GRID_ID` (seção 13):
exigência real que não aparece como `required`.

**O motivo não basta para marca de catálogo** (medido no `/items/validate` em 06/10/2026, mesma
categoria): com `BRAND` "Genérica" o item passa até sem GTIN e sem motivo; com `BRAND` "Natura" ele
recusa sem GTIN **e também com `EMPTY_GTIN_REASON`** (`value_id` 17055160), e só passa com um GTIN
válido. Não há como saber antes pela ficha. A tela de criação tem o campo opcional "Código de
barras (GTIN/EAN)" (grava em `produto.gtin_produto`, sem validação na tela — pedido do usuário em
06/10/2026); a recusa do ML vem traduzida pedindo o código.

**Família só agrupa com atributos fixos iguais (06/10/2026, conta de teste).** Duas calças com o
mesmo `family_name`, mesma categoria e mesma tabela de medidas, mas `MODEL` "Basica" × "Teste" e
`PANT_TYPE` "Flare" × "Jeans", foram publicadas **sem erro** e com `family_id` diferentes: cada
página mostrava só a própria variação, sem seletor. Só podem diferir os atributos que a categoria
deixa variar (`allow_variations`: em Calças, `COLOR`, `SIZE`, `FABRIC_DESIGN`, `SELLER_SKU`, `GTIN`...).
`validarAtributosComunsFamilia()` barra isso na criação de família e ao adicionar variação
(comparando também com as variações já publicadas).

**As medidas da embalagem também contam (21/10/2026).** No ML, `SELLER_PACKAGE_*` (altura,
largura, comprimento e peso do pacote) é atributo de **nível de User Product**, não do item: o
atributo aparece na ficha do User Product (`GET /user-products/{id}`), junto com `MODEL`, `GENDER` e
`BRAND`. Por isso duas variações com a mesma marca, modelo, gênero, material e tipo de calça, mas
com **medidas de embalagem diferentes**, caem em **User Products diferentes** — e daí vem o efeito
observado na conta de teste:

- os dois anúncios ficam na **mesma família** (o `family_id` é o mesmo) e o anúncio aparece inteiro;
- mas cada página mostra **só a variação dela** (a cor e o tamanho são do User Product, e cada UP
  tem um só) — **não há seletor de variação** para o comprador escolher a outra cor;
- cada UP tem os seus próprios atributos: o do "Azul 44" tinha `SELLER_PACKAGE_HEIGHT 8 cm`,
  `LENGTH 30 cm`, `WEIGHT 600 g`, e o do "Vermelha 42" tinha `10 cm`, `20 cm` e `500 g`.

Ou seja: divergência de embalagem **não impede a família**, mas **parte o grupo em User Products** e
tira o seletor de variação do comprador. `validarAtributosComunsFamilia()` passou a comparar as
quatro medidas entre os produtos do grupo (também na edição), e a tela de criação mostra a
divergência na conferência, com o campo para igualar.

(Ver a correção de 27/10/2026 no fim da seção 10: os testes abaixo foram na conta de teste, e a
falta de seletor provavelmente vem dela.) **Igualar a embalagem não basta: a cor também pertence à identidade do User Product (21/10/2026,
conta real).** Com as medidas igualadas (8 × 20 × 30 cm / 600 g nos dois produtos) e os PARENT_PK
iguais (MODEL Basica, GENDER Feminino, BRAND Sawary, MAIN_MATERIAL Jeans, PANT_TYPE Flare), a
família `6352005783006928` foi republicada: o "Azul 44" **reutilizou** o User Product antigo
(`MLBU5376200201`) e o "Vermelho 42" **abriu um UP novo** (`MLBU5601231301`) — os dois com as
mesmas medidas e a mesma tabela (`10357822`). O que os distingue é a **cor** (`COLOR` Azul ×
Vermelho); o `SELLER_SKU` também difere (78643 × 123123), mas ele está na lista `allow_variations`
da categoria — não foi isolado qual dos dois separa. Na prática cada cor é uma página própria e o ML
**não oferece seletor entre UPs**: o comprador abre a variação como **produto individual** (visto no
navegador em 21/10). Detalhes e consequências na seção 10.

**Tipo de anúncio (`listing_type_id`) no MLB** — `GET /sites/MLB/listing_types`, 06/10/2026:
`gold_special` = **Clássico**, `gold_pro` = **Premium** (há ainda `gold_premium` "Diamante" e os
legados `gold`/`silver`/`bronze`/`free`). Até essa data `normalizarTipoAnuncio()` lia `gold_special`
como Premium: o anúncio ia certo ao ML, mas a sincronização de volta o gravava como Premium na tela.

**Usuários de teste — regras (06/10/2026):** no máximo 10 por conta; somem após 60 dias sem
atividade (comprar, perguntar, publicar); nenhum recurso lista os criados nem recupera a senha, então
a resposta do POST precisa ser guardada na hora. Só negociam entre si. Não existe API de comprador
para gerar pedido: para ter venda de teste, um segundo usuário de teste compra o anúncio pelo
checkout do site, e o pedido chega ao sistema pelo `orders_v2` como qualquer outro.

**Cota esgotada e sem como liberar vaga (21/10/2026, conta real).** A conta está no limite (10/10):
`POST /users/test_user` responde `403 "maximum quantity of test user reached for the specified
client owner"`. Não há API de exclusão: `DELETE /users/test_user/{id}` responde `405 Not Allowed`
(rota inexistente), e não há pedidos na conta que revelem os ids dos usuários de teste já criados.
Só sobra vaga com o expurgo por inatividade (60 dias) — ou pedindo à equipe do ML. Única credencial
guardada no projeto: a da produção (`TESTUSER2172080626929607234` / id `3733781054`).

**A validação roda sempre, não só em homologação (03/09/2026).** `criarAnuncioProduto` e
`criarAnuncioFamilia` chamam `validarAnuncioMercadoLivre()` antes do `POST /items` em qualquer modo.
São as mesmas exigências do POST — atributo fora da lista da categoria, `SIZE_GRID_ID` ausente,
medidas da embalagem faltando — só que sem criar nada, o que transforma anúncio recusado pelo ML em
erro de tela. Na família importa mais: como cada membro é um POST próprio, sem validar antes o quinto
membro recusado deixava quatro anúncios no ar para serem encerrados na volta. Agora todos os membros
são validados primeiro e, se um reprova, nada é publicado. As causas de `"type": "warning"` não
impedem a publicação: voltam no corpo do 201 (`avisos`) e viram toast na tela de revisão, porque um
201 não garante que tudo subiu como enviado (mesma lição da automação de preços, seção 3).

**Também exposta como validação de formulário (09/09/2026).** `POST /api/anuncios/validar` recebe o
mesmo corpo de `POST /api/anuncios` e roda exatamente o mesmo caminho da criação — as duas funções
aceitam `{ somenteValidar: true }` e saem logo depois do `validarAnuncioMercadoLivre()`, antes de
publicar qualquer coisa. Duplicar o caminho num "validador" próprio faria a tela aprovar um payload
que a publicação depois recusaria. A tela de configuração do anúncio (`Configurar.tsx`) chama isso no
botão "Próximo": erro do ML barra o avanço e aparece com o formulário ainda aberto; avisos
(`"type": "warning"`) só viram toast e deixam passar. Resposta: `{ validado: true, avisos: [] }`, ou
o erro normal do ML com o status dele.

**Implementado como modo homologação**, ligado pelo toggle na tela de Configurações e guardado em
`configuracao_sistema.modo_homologacao_ml_configuracao_sistema` — no banco, e não em variável de
ambiente, para quem vai testar poder ligar sem reiniciar container nem ter acesso ao servidor. Com ele, `criarAnuncioProduto`/`criarAnuncioFamilia` montam o payload normalmente e
chamam `validarAnuncioMercadoLivre()` em vez de `criarAnuncioMercadoLivre()`: **nada é criado no ML
nem no banco**. O service devolve `{ homologacao: true, mensagem }` em vez de um `AnuncioComItens`,
o controller responde 200 (não 201) e a tela de revisão troca "Publicar" por "Validar" e não avança
para a etapa Concluído — que falaria de um anúncio no ar e ofereceria um link inexistente.

`GET /api/anuncios` devolve `modo_homologacao` junto da listagem, e é dele que sai o aviso — exibido
na **primeira** etapa da criação, não na revisão: as imagens sobem para a conta já na etapa de
configuração, então avisar no fim seria avisar depois do único efeito que o modo não desfaz. Um modo
que muda o que o botão "Publicar" faz sem aparecer em lugar nenhum é armadilha para quem esquecer
que ligou.

Duas coisas que o modo **não** cobre, e por isso ficam no aviso da tela:

- Editar e pausar/reativar continuam indo para o ML de verdade — não há dry-run para eles.
- As imagens sobem para a conta em `POST /pictures/items/upload` no momento do upload, na etapa de
  configuração, muito antes da validação. A homologação não desfaz isso.

O erro de validação **não** vem numa frase pronta. O corpo do 400 traz em `message` uma chave
interna (`body.required_fields`, `validation_error`) e o motivo real em `cause`, uma lista com uma
entrada por problema — cada uma com `code`, `message` e `references`. Mostrar `message` direto ao
usuário exibe a chave crua, que não diz o que corrigir: `descreverErroMercadoLivre()`
(`utils/mercadoLivre.ts`) junta as mensagens de `cause`, deduplicadas (um campo faltando gera uma
entrada por variação), e o corpo inteiro vai para o log, porque `references` é o que identifica qual
atributo foi recusado.

---

## 10. Modelo User Products — `family_name` no lugar de `title`

A conta usada no projeto está no modelo **User Products**. Confirmado na própria conta em
28/08/2026 lendo os itens publicados: cada tamanho é um MLB separado, com `variations: []`, todos
com o mesmo `family_id` e cada um com seu `user_product_id`.

```
MLB4309535323  family_id 7373717422599629  user_product_id MLBU3562592699  variations 0
  family_name  "Calça Jeans Skinny Ri19 Levanta Bumbum E Realça Suas Curvas"
  title        "Calça Jeans Skinny Ri19 Levanta Bumbum E Realça Suas Curvas Azul Jeans 40"
MLB5941560388  mesmo family_id, "... Azul Jeans 42"
MLB4309585839  mesmo family_id, "... Azul Jeans 36"
```

### Quem escreve o título

O ML, e não o vendedor: `title` = `family_name` + os atributos de variação do item. As três
variantes de payload foram testadas com `POST /items/validate` na conta (28/08/2026):

| Payload | Resposta |
| --- | --- |
| `family_name`, sem `title` | passa (400 apenas com causas `type: "warning"`, nenhuma `error`) |
| `family_name` **e** `title` | `400 body.invalid_fields` |
| só `title` | `400 body.required_fields` → `[family_name]` |

Ou seja: mandar o título junto **não** é redundância inofensiva, é erro. `criarAnuncioProduto` e
`criarAnuncioFamilia` enviam só `family_name` e o título local passa a ser o que o ML devolveu na
resposta — guardar o digitado deixaria a tela mostrando um título que não é o do anúncio, e a
primeira sincronização o sobrescreveria de qualquer forma.

Consequência para a tela: o campo de criação pede o **nome genérico, sem cor e sem tamanho**. Se o
usuário digitar o título completo, o ML repete a variação no fim ("... Azul 40 Azul Jeans 40").

O que cada origem manda em `family_name`:

| Origem do anúncio | `family_name` |
| --- | --- |
| Produto único | o nome digitado no anúncio — a "família" tem um membro só |
| Família | o `nome_familia` do sistema |

Para o produto único **não** se usa `nome_produto`: ele costuma carregar a variação junto ("Air
Force azul 40").

### O que é o User Product (e por que o seletor de variação some)

Cada **User Product** é o "produto pai" no modelo do ML: o anúncio que o comprador vê, com o
`family_name` e as variações dentro dele. Os itens da mesma página de variação (as cores e os
tamanhos que o seletor oferece) pertencem ao **mesmo** User Product; o `family_id` agrupa páginas
diferentes.

Consequência prática: um anúncio que está na mesma família, mas em **User Products diferentes**,
aparece no site como **duas páginas** — o comprador chega numa delas e não tem o seletor para
trocar de cor. Foi o que aconteceu com a família de teste: o "Azul 44" e a "Vermelha 42" estavam
no mesmo `family_id` (`6352005783006928`), mas em User Products distintos (`MLBU5376200201` e
`MLBU5599240043`), e o motivo foram as **medidas da embalagem** diferentes, que são atributo de
nível de UP (seção 6). Corrigir isso exige que os produtos tenham as mesmas medidas (e os anúncios
já publicados precisariam ser republicados: o ML não junta User Products que já existem).

**A cor participa da identidade do UP — igualar a embalagem não foi suficiente (21/10/2026, conta
real).** Igualadas as medidas (8 × 20 × 30 cm / 600 g) e republicada a família, o "Azul 44"
**reentrou** no UP antigo (`MLBU5376200201`) e o "Vermelho 42" **abriu UP novo**
(`MLBU5601231301`): os dois UPs com os PARENT_PK iguais (MODEL Basica, GENDER Feminino, BRAND
Sawary, MAIN_MATERIAL Jeans, PANT_TYPE Flare), as mesmas medidas e a mesma tabela (`10357822`). As
únicas diferenças entre os dois UPs são a cor (`COLOR` Azul × Vermelho) e o `SELLER_SKU` (78643 ×
123123 — que está na lista `allow_variations` da categoria). Ou seja: **cor diferente = User
Product diferente**, mesmo com todo o resto igual. Verificado no navegador (21/10): a página de
produto abre **sem nenhum seletor**, como um produto individual — cada UP tem uma variação ativa
só, e o ML não cruza UPs na navegação. Para o seletor aparecer, as variações têm de estar no
**mesmo UP** (na prática, o menu de tamanhos da mesma cor; cores distintas nunca aparecem juntas na
mesma página). Não isolado: não se testou se um `SELLER_SKU` distinto, sozinho, também separa UPs
(o teste controlado seria dois tamanhos da mesma cor com o mesmo SKU).

**Correção (27/10/2026): a família está certa; o que falta é testar fora da conta de teste.**
Reconferido pela API no servidor: a conta conectada é o usuário de teste `3733781054`
(`TESTUSER2172080626929607234`, tag `test_user`) — não a conta real, como dizia o parágrafo acima — e
os dois MLBs ativos (`MLB5441058369` Azul 44, `MLB5441069855` Vermelho 42) têm a tag `test_item`.
Fora isso, o grupo está como o modelo pede: mesmo `family_id`, mesmos atributos fixos e embalagem,
`COLOR` com `value_id` da lista (52028 × 51993), e
`GET /sites/MLB/user-products-families/6352005783006928` lista os UPs da família (inclusive o
`MLBU5599240043`, que só tem o item encerrado `MLB7862228164`). **Um UP por combinação de cor e
tamanho é o normal no modelo User Products, não é defeito**: segundo a documentação do ML, o seletor
de variação da página é montado a partir da família, não de dentro de um único UP.

**Causa medida (27/10/2026, navegador logado como comprador de teste): falta de Mercado Envios no
vendedor.** A página do UP (`www.mercadolivre.com.br/<slug>/up/MLBU...`) **tem** o seletor "Cor",
mas lista só a própria cor e mostra "Este produto está indisponível" (`no_stock_status`,
`has_stock:false`, `NOT_WINNER`) — o seletor esconde as opções sem oferta comprável, e nenhuma é.
Motivo: o vendedor de teste tem `status.mercadoenvios: "not_accepted"` e só os modos `custom` e
`not_specified` em `/users/{id}/shipping_preferences`, enquanto o MLB exige `me2`
(`mandatory_settings.mode`). Os itens ficam com `shipping.tags: ["adoption_required"]` e sem cobertura
(`/items/{id}/shipping_options` → 404 `no_coverage_options_found`). A página antiga do item (link
`produto.`) ainda aceita a compra com "Entrega a combinar" — foi por ela que o Azul vendeu em
21/10 —, mas a página do UP, que é a que agrupa as cores, não conta essas ofertas. Testado:
`PUT shipping.mode: "custom"` fez a página oscilar e voltar a "indisponível"; `mode: "me2"` responde
200 mas o ML grava `not_specified` de novo. Não há API para o vendedor aderir ao Mercado Envios: é no
painel do vendedor, logado como ele, e a senha do vendedor de teste não foi guardada.
Consequência: **nesta conta de teste o seletor de cor não tem como aparecer**; o código não manda
`shipping` (o ML usa o padrão da conta), então na conta real, que tem Mercado Envios, os itens saem
com `me2` e entram na página do UP. Para conferir de novo: `GET /items/{id}` → `shipping.mode` deve
ser `me2` e sem `adoption_required`.

### Família = N anúncios, não um anúncio com variações

O array `variations` do `POST /items` é o formato antigo e não vale aqui. `criarAnuncioFamilia`
publica **um `POST /items` por membro**, todos com o mesmo `family_name`; o agrupamento é feito pelo
ML, que atribui o `family_id`.

Localmente o grupo é gravado no **mesmo formato que a sincronização já produzia**: anúncio-pai com
`codigo_anuncio = "FAM-{family_id}"` e um `anuncio_item` por MLB membro (o MLB no
`codigo_anuncio_item`, não `MLB-VAR-{id}`). Isso não é detalhe de gravação: editar, pausar/reativar
e sincronizar família já iteram os MLBs dos itens (`isAnuncioFamilia`), então anúncio criado aqui e
anúncio importado passaram a percorrer exatamente o mesmo caminho.

Publicação parcial é tratada: se o POST de um membro falhar depois de outros já terem subido, os já
publicados são encerrados (`status: "closed"`) antes do erro subir — senão ficariam à venda sem
nenhum registro local que os controlasse. Se algum não puder ser encerrado, a mensagem diz qual.
Desde 03/09/2026 esse caminho é o último recurso: a validação de todos os membros (seção 6) roda
antes de qualquer publicação.

### As três regras que o ML não cobra na resposta (03/09/2026)

Como cada variação é um `POST /items` independente, o ML responde `200` para cada um e só depois
tenta agrupá-los pelo `family_name`. **Quando o agrupamento não é possível, nada falha**: os itens
ficam no ar soltos, como anúncios sem relação, disputando a mesma busca. Não há erro para tratar —
a checagem tem de ser feita antes de publicar. É o que `validarVariacoesFamilia()`
(`services/anuncios.ts`) faz:

1. **Quem pode variar quem decide é o ML.** A tag `allow_variations` do atributo em
   `GET /categories/{id}/attributes` diz se aquele atributo pode variar naquela categoria. O projeto
   usava só um checkbox local (`variante_categoria_atributo`), então dava para marcar "Cor" numa
   categoria que só varia por "Tamanho" — e publicar itens soltos sem nenhum aviso. A tag agora é
   gravada em `categoria_atributo.permite_variacao_categoria_atributo` na importação; "variante" só
   pode ser marcado onde ela é verdadeira (o checkbox fica desabilitado na tela de categoria), a
   reimportação desmarca o que o ML deixou de aceitar, e a publicação recusa o resto.
2. **Todas as variações usam os mesmos atributos.** Variação sem valor no atributo de variação não
   entra no grupo.
3. **Cada combinação é única.** Duas variações "Azul / 40" viram dois anúncios idênticos.

Família com mais de um membro e nenhum atributo de variação também é recusada: sem ele não há o que
diferencie um irmão do outro.

**O grupo sobrevive ao delete, e o anúncio novo é pai novo (21/10/2026).** O `family_id` é do grupo
da conta: apagar os itens (`deleted: "true"`) não apaga a família nem os User Products. Republicar
produtos com o mesmo `family_name` e os mesmos atributos reencaixa os novos MLBs **na mesma
família** — inclusive a de um anúncio já excluído daqui e arquivado pela regra das vendas (seção
2.1). O anúncio recreado, porém, é LEGITIMAMENTE outro anúncio: não é revivido o pai arquivado.
Quando a exclusão com venda arquiva o pai, o `codigo_anuncio` do arquivado recebe o sufixo
`-HIST-{id_anuncio}` (tombstone), soltando o código `FAM-{family_id}` para um pai novo nascer sem
estourar `uk_anuncio_codigo`; se algum pai arquivado ainda segurar o código,
`criarAnuncioFamilia()` renomeia na hora e insere o pai novo. Pai **vivo** com o mesmo código é o
mesmo grupo do ML no ar — aí os membros novos entram nele (único caso de reutilização). As vendas
antigas ficam no pai arquivado, amarradas aos seus `anuncio_item`.

**O ML ignora as fotos do POST quando reencaixa o item num User Product antigo (21/10/2026).**
Aparentemente `POST /items` com `pictures` só cria galeria em User Product NOVO; reutilizando um UP
que já existiu (item apagado depois), a galeria fica a do produto antigo e o anúncio recreado nasce
com as imagens do anterior — testado e confirmado (`GET /user-products/{id}` listou só a foto
antiga; `PUT /user-products/...` e `DELETE /user-products/...` nem existem nesse fluxo, ambos 404).
O conserto (e o que a doc oficial garante): **`PUT /items/{id}` com `pictures` repassa ao User
Product de forma assíncrona** — a galeria é dele, não do item. `criarAnuncioFamilia()` e
`criarAnuncioProduto()` então reenviam as fotos por `PUT /items` logo depois de publicar
(`atualizarAnuncioMercadoLivre`), idempotente em UP novo. Falha não derruba a criação: vira aviso
e a ressincronização conta o estado real do ML.

### Cada variação tem a própria galeria

**Cada variação é um anúncio separado, e a navegação do comprador é por "pickers" (21/10/2026).** No
modelo User Products não existe mais o array de `variations` — cada variação é publicada como
`POST /items` próprio, com MLB e UP próprios, e no painel do vendedor aparece como anúncio
individual. Para o comprador, os itens da mesma família (mesmo `family_id`) formam a **User
Products Page (UPP)**, e a navegação entre variações é pelos **pickers** (seletores de cor/tamanho
da página de produto), que substituem a fileira de miniaturas de variações do modelo antigo — não
há mais um carrossel com a foto da outra variação: cada UP tem a própria galeria e o comprador
troca de variação pelos seletores. Para o picker de cor renderizar a amostra (quadrado/foto da cor),
o valor de `COLOR` precisa ser uma **cor padrão do ML** — na publicação manual pelo sistema o ML
vincula valores padrão automaticamente (ex.: `Azul` → id `52028`), mas texto livre como `Vermelha`
fica com `value_id: null` e pode degradar a renderização do picker; vale usar nomes de cores do
catálogo do domínio (ex.: `Vermelho`). Verificado na família de teste: os UPs azul e vermelha têm
os mesmos PARENT_PK (MODEL, GENDER, MATERIAL...) e dividem a grade de talles (`SIZE_GRID_ID`
9442735), então o agrupamento pré-requisito se sustenta — a apresentação final é do front do ML.

`pictures` é do item, e no User Products o item é a variação. Mandar o mesmo array para todos os
irmãos (o que `criarAnuncioFamilia` fazia até 03/09/2026) faz quem escolhe "Azul" ver a foto da
vermelha. O payload de criação passou a aceitar `imagens` por item; quem não envia foto própria
herda as comuns do anúncio, que é o certo quando a variação é só de tamanho.

### Renomear depois de publicado

Na edição vale a mesma troca: `PUT /items/{id}` recebe **`family_name`**, não `title`. O ML
recalcula o título e replica a mudança para todos os itens do mesmo User Product, de forma
assíncrona — o `family_name` e o `title` dos itens mudaram em cerca de **1 minuto** nos testes,
tanto na conta de teste (02/10/2026) quanto na conta real (21/10/2026). A tela avisa isso ao
concluir uma edição com troca de nome.

**Correção de 02/10/2026 — testado na conta de teste:** `PUT /items/{id}` com `family_name` foi
recusado **sempre** (`400 BODY_INVALID_FIELDS — The field family name is invalid`), mesmo repetindo
o valor atual e mesmo 10 minutos depois de publicar; `PUT` só com `title` responde `You cannot
modify the title if the item has a family_name`. O que aceitou foi o recurso da família,
`PUT /user-products-families/{family_id}` com `{ family_name }`. O recurso da família só existe
cerca de **30 s** depois da publicação (antes, `404`).

**Refatoração de 21/10/2026 — testado na conta real:** o recurso da família passou a ser o caminho
**principal** (`renomearNoMercadoLivre()`, em `services/anuncios.ts` — primeiro busca o item via
multiget e, com `family_id` em mãos, chama `PUT /user-products-families/{family_id}`; o
`PUT /items` com `family_name` é só o fallback, para item sem `family_id` ou família recusada).
Nesse mesmo teste, **renomear pela família funcionou num anúncio com venda** (`MLB5343179005`,
`tem_venda = 1`): a afirmação da documentação oficial de que o `family_name` só pode ser alterado
"enquanto nenhuma venda" não se sustenta — pelo menos não para o rename via página da família. O
bloqueio à venda continua valendo, isso sim, para `title`, `condition` e `buying_mode` via
`PUT /items/{id}` (seção 2). Logo depois de renomear pela página da família o ML pode responder
`409 conflict` (KvsException) a outro `PUT` no mesmo item — é o ML ainda gravando;
`atualizarAnuncioMercadoLivre()` espera e repete até 3 vezes.

**Dois detalhes do lado do projeto (21/10/2026):**

- **Título local de família.** O sistema guarda o título do pai a partir do `family_name` **do membro
  que pertence à família do código local** (`FAM-{family_id}`) — um membro que o ML agrupou noutra
  família (atributos fixos divergentes, abaixo) tem `family_name` próprio e não deve batizar o grupo.
- **Grupos com mais de uma família.** O grupo local pode reunir MLBs em famílias User Product
  **diferentes**: o ML não agrupa itens com atributos fixos divergentes (ver seção 6), e o
  `user-products-families` renomeia **uma** página só. A edição de nome do sistema manda o
  `PUT /user-products-families/{family_id}` para **cada** `family_id` distinto dos membros (via
  multiget), recusa a edição inteira se qualquer família recusar, e roda
  `reconciliarFamilyId()` depois.

O limite do `family_name` é o `max_title_length` do domínio — 60 em MLB-PANTS, verificado em
`GET /categories/{id}`. `GET /user-products/{user_product_id}` devolve o User Product com `name`
(título composto), `family_name`, `domain_id` e atributos; `GET /families/{id}` não existe.

### Trocar atributo de variação depois de publicado (21/10/2026, conta de teste)

O `PUT /items/{id}` troca atributo de variação (cor, tamanho) de um anúncio publicado — o mesmo
caminho do `family_name`. Testes na conta de teste, no item `MLB5440611285` do anúncio #459
(família `6352005783006928`, tabela de medidas `9442735`):

| Teste | Payload | Resposta |
| --- | --- | --- |
| A — cor | `{ "attributes": [{ "id": "COLOR", "value_name": "Preto" }] }` | **200**. O título virou "Calças Legais Preto 44" e o `family_id` continuou o mesmo |
| B — tamanho | `{ "attributes": [{ "id": "SIZE", "value_name": "42" }, { "id": "SIZE_GRID_ROW_ID", "value_name": "9442735:2" }] }` | **200**. Título "Calças Legais Preto 42", mesmo `family_id` |
| C — tamanho sem linha | `{ "attributes": [{ "id": "SIZE", "value_name": "46" }] }` | **400** `invalid.fashion_grid.size.values` — "Attribute [SIZE] is not valid" |

Ou seja: **tamanho só vai junto com a linha da tabela de medidas** (`SIZE_GRID_ROW_ID`), senão o ML
recusa. A cor não precisa de nada além do valor. O `MAIN_COLOR` não existe nesses itens (é
derivado pelo ML e não aparece no `GET /items/{id}`).

**Só envie o que mudou.** Reenviar um atributo que o item já tem faz o ML revalidar o valor, e
um valor livre que ele aceitou na publicação é recusado nessa hora: o item da Vermelha 42 (cor
"Vermelha", que não é um dos 51 valores da lista fechada do ML) foi recusado com "Vermelha" não é
um valor aceito pelo Mercado Livre no atributo "Cor" quando a troca de tamanho mandou a cor junto.
No mesmo teste, o ML **aplicou a parte válida da troca mesmo recusando o pedido** — o item ficou
com o tamanho novo e a equivalência antiga, e o pedido seguinte foi recusado com "Attribute [SIZE]
is not valid" até o ML assentar. Depois que o ML recusa, confira o `GET /items/{id}` antes de
tentar de novo.

**O `family_id` não muda** com a troca de cor ou tamanho: o item continua na mesma família, com o
título recomposto pelo ML (`family_name` + atributos de variação). O `user_product_id` também.

### Um `400` do `/items/validate` nem sempre é reprovação

O validate responde `400` também quando **todas** as causas são `type: "warning"` — atributo
read-only ignorado (`item.attributes.ignored`), `shipping.lost_me1_by_user`,
`item.shipping.mandatory_free_shipping`. São coisas que o `POST /items` aceitaria, apenas avisando.
Tratar isso como erro reprovava em homologação um anúncio que publicaria sem problema, então
`validarAnuncioMercadoLivre()` só derruba a validação quando existe alguma causa `type: "error"`;
as demais voltam como avisos e entram na mensagem de "passaria na validação".

---

## 7. Sincronização

Não há agendador de sincronização (os `setInterval` do backend são só de limpeza: o limite de
tentativas de senha, em `utils/loginRateLimit.ts`, e o expurgo diário da auditoria de
notificações, seção 11). A reconciliação contínua é pelos webhooks (seção
11). A sincronização em massa — `sincronizarAnunciosML()` (conta inteira, em lotes de 20) e
`sincronizarVendasML()` — roda sozinha uma vez, logo depois de conectar a conta pelo OAuth; os
botões "Sincronizar ML" das telas saíram em 02/09/2026. `POST /api/anuncios/:id/sincronizar`
continua existindo para um anúncio só. Abrir `/anuncios` lê só o banco local.

**Multiget limitado a 20 ids.** `buscarAnunciosEmLoteMercadoLivre()` quebra a lista em lotes de 20
por conta própria (#56) — antes dependia de quem chamava, e `anuncioPossuiVenda()` mandava todos os
MLBs de uma família de uma vez.

**Renovação do token** — sob demanda, em `obterTokenAcessoMercadoLivre()`, quando o token guardado
expirou. O ML troca o refresh token a cada uso, então duas renovações paralelas com o mesmo refresh
token fazem a segunda receber `invalid_grant` e derrubam a conexão. Por isso
`renovarTokenMercadoLivre()` guarda a renovação em andamento numa promise compartilhada: quem chega
durante uma renovação espera a mesma (#56). Isso cobre um processo só, que é o que o projeto roda.

---

## 7.1. Status do item: `under_review` é o anúncio publicado que o ML ainda não liberou (11/11/2026)

Regra observada na conta de teste ao publicar um anúncio novo: o `POST /items` responde 200 e o
item é criado, mas o status devolvido é **`under_review`** — o ML segura o anúncio para análise
(anúncio novo, conta nova, categoria ou atributo com pendência). Não é erro e não é recusa: o
item existe, com preço, quantidade, título e permalink, e aparece para o comprador quando a
aprovação sair.

**O que o projeto fazia:** todo status fora de `active`/`paused` era gravado como "encerrado"
(`normalizarStatusML` em `backend/src/services/anuncios.ts`). Efeito observado na tela: o anúncio
publicado sumia da listagem logo depois de criado, o indicador contava-o em "Sem estoque/Encerrado"
e o vendedor via "Encerrado" num anúncio que acabara de publicar — a impressão de que a publicação
tinha falhado. Confirmado ao vivo em 11/11/2026 na conta de teste (anúncio `MLB5545428635` criado
com status `under_review` no ML e "Encerrado" no sistema).

**O que passa a valer (11/11/2026):**

| Status do ML | Status local | Quando |
|---|---|---|
| `active` | `ativo` | em venda |
| `paused` | `pausado` | pausado pelo vendedor |
| `under_review` | `em_analise` | publicado, aguardando aprovação do ML |
| qualquer outro (`inactive`, `payment_required`, `closed`) | `encerrado` | fora de venda |

- "em_analise" é estado que **só o ML produz**: a tela não o envia e o backend nunca o manda no
  payload do `PUT /items` (não existe no vocabulário de status do ML).
- O anúncio em análise continua visível na listagem, entra no card "Em análise" e pode ser
  encerrado ou editado.
- Anúncio em análise **bloqueia** novo anúncio do mesmo produto/família, como ativo e pausado
  bloqueiam — o item já foi publicado, mesmo que ainda em análise.
- **A transição acontece DEPOIS do `POST /items`:** a resposta do POST vem com o status `active`
  e o item passa para `under_review` na sequência (confirmado em 11/11/2026: `MLB7979943196` foi
  criado como "active" e já estava em `under_review` quando o anúncio foi conferido, segundos
  depois). Por isso a publicação **rele o item no ML** (`GET /items/{id}`) antes de gravar o status
  local (`statusCriadoNoML`, em `backend/src/services/anuncios.ts`). Gravar o status da resposta do
  POST deixaria o anúncio "ativo" no sistema enquanto o ML o segura para revisão.
- Como a busca do ML não devolve item em análise, **a sincronização não alcança esse estado**: o
  status de um anúncio que entra em análise depois de publicado só é corrigido pelo sync individual
  (`POST /api/anuncios/:id/sincronizar`) ou pelo webhook de `items`, quando o app do ML estiver
  apontando para a URL de notificações.
- **A releitura logo depois do POST ainda pega "active"**: a transição leva alguns segundos. Por
  isso a publicação pergunta de novo (até três vezes, com 3s de intervalo) antes de gravar o
  status local — `statusCriadoNoML`, em `backend/src/services/anuncios.ts`. Se o ML não responder,
  o que a resposta do POST disse fica valendo.
- Mudança de schema: `anuncio.status_anuncio` e `anuncio_item.status_anuncio_item` ganharam o
  valor `em_analise` (ver `banco de dados/kanzas-bd.sql`).


## 8. `value_type` dos atributos da categoria

`GET /categories/{id}/attributes` devolve, para cada atributo, um `value_type` que define como o
valor deve ser enviado em `attributes[].value_name`. Três casos importam ao projeto:

| `value_type` | O que o ML espera | Como o projeto trata |
| --- | --- | --- |
| `list` | um dos `values[].name` da categoria (o ML casa o texto com o `value_id` quando reconhece) | a importação grava cada `values[].name` em `atributo_opcao`; em atributo com `codigo_atributo_ml` a lista é **fechada** (ver abaixo) |
| `number_unit` | número **acompanhado da unidade** (`"100 mL"`); só o número é rejeitado ou mal interpretado | a importação grava o `default_unit` em `atributo.id_unidade`; o campo guarda só o número e `formatarValorAtributoML()` cola a unidade no envio |
| `string` / `number` | texto ou número livre | campo de texto simples |

O `value_type` **não** é gravado no banco — é inferido de volta pelo que a importação deixou: ter
opções em `atributo_opcao` significa `list`, ter `id_unidade` significa `number_unit`. Isso basta
para escolher o campo na tela, e evita uma coluna a mais para um dado que só a importação conhece.

### Lista fechada em atributo do ML (03/09/2026)

O ML **não** aceita texto livre num atributo `list`: ele tenta casar o `value_name` com um
`value_id` da categoria e, quando não reconhece, recusa a publicação inteira com

```
Attribute [GENDER] is not valid, item values [(null:Feminina)]
```

O `null` antes dos dois-pontos é o `value_id` que ele não conseguiu resolver. Foi o que aconteceu
ao digitar "Feminina" num `GENDER` cuja categoria só oferecia outros valores.

Por isso a lista passou a ser fechada em quem tem `codigo_atributo_ml`:

- `validarValoresDeLista()` (`services/produtos.ts`) recusa, com 400 e a lista de valores aceitos,
  qualquer valor fora das opções de um atributo do ML que já tenha ao menos uma opção. Roda nos
  quatro caminhos de escrita: cadastro manual, edição de produto, import de NF-e e
  `atualizarDadosParaAnuncio()` (tela de criar anúncio).
- `OpcaoCombobox` com `restrito` só grava valor escolhido da lista; o que for digitado filtra e é
  descartado no blur.
- `registrarOpcaoDigitada()` **não** promove mais valor digitado em atributo do ML — a única fonte
  de opções ali é a importação da categoria. Em atributo local (sem código do ML) ela segue valendo.
- Reimportar os atributos da categoria agora também **remove** opções que o ML não lista mais
  (preservando as já referenciadas por algum produto, que a FK protege). É o caminho para limpar
  valores promovidos por engano antes desta mudança, e para trazer valores novos da categoria.

Consequências que valem lembrar:

- **A lista de opções é um espelho local e envelhece.** Uma categoria ganha valores novos no ML sem
  avisar; num atributo do ML o caminho passou a ser reimportar a categoria, não digitar por fora.
- **Quem escreve a unidade é o backend.** Se a tela também escrevesse, o valor sairia como
  `"100 mL mL"`. `formatarValorAtributoML()` só acrescenta a unidade quando ela ainda não está lá, e
  a tela grava o número puro.

---

### 8.1. Árvore de categorias — `/sites/MLB/categories/all` (23/09/2026)

A busca por nome de categoria (`GET /api/categorias/buscar-ml?q=`, combobox de criar/editar
categoria) precisa da árvore inteira do MLB. `GET /sites/MLB/categories/all` a entrega de uma vez:
um JSON comprimido em **gzip** (~1,5 MB baixados, ~29 MB descomprimidos, ~12,2 mil nós, dos quais
~10,6 mil folhas), em forma de objeto `{ id: nó }`. Cada nó traz `children_categories` (vazio = folha,
ou seja, postável) e `path_from_root`.

- O ML serve o arquivo como `Content-Type: application/json` **sem** `Content-Encoding: gzip`, então
  o cliente HTTP não descomprime sozinho: `buscarArvoreCompletaCategoriasMercadoLivre()` baixa como
  `arraybuffer` e passa por `gunzipSync` quando os bytes começam com o cabeçalho gzip.
- Antes o projeto montava a árvore nó a nó (`/sites/MLB/categories` + `/categories/{id}` por
  filho): ~12 mil requisições, minutos de espera na primeira busca após cada reinício do backend.
  Com o dump, download + parse levam ~1,5 s.
- O cache fica em memória em `utils/arvoreCategoriasML.ts` (24 h) e é aquecido em segundo plano
  ao subir o servidor (`aquecerArvoreCategoriasML()` em `server.ts`), quando há ML conectado.
- `/sites/MLB/categories/all` respondeu sem token no teste, mas `/sites/MLB/categories` já foi
  bloqueado pelo PolicyAgent (403) sem `Authorization` — por isso o token vai junto.

---

## 9. Tarifa de venda — `listing_prices`

`GET /sites/MLB/listing_prices?price={preco}&listing_type_id={tipo}` devolve, entre outros campos,
`sale_fee_amount`: o que o ML cobrará por uma venda daquele preço naquele tipo de anúncio, **já
composto** — percentual da categoria mais a parcela fixa por unidade. `category_id` é opcional mas
importa, porque o percentual varia por categoria.

Usado em `buscarTarifaMercadoLivre()` (`utils/mercadoLivre.ts`), exposto por
`GET /api/anuncios/tarifa?preco=&tipo=&categoria=` e consumido pela etapa de revisão do anúncio.

Antes disso a tela usava dois percentuais fixos no código (11% clássico, 16% premium). Isso errava
de três formas: não acompanhava mudança de tarifa, não variava por categoria e ignorava a parcela
fixa — que pesa proporcionalmente mais nos itens baratos, inflando a margem exibida justamente onde
ela é mais apertada. Quando a consulta falha, a tela **não** volta a estimar: diz que a análise está
indisponível, porque um número chutado com cara de exato é pior que número nenhum.

Vale para o `/financeiro` (issues #25/#26): o lucro deve sair da mesma fonte, não de percentual
recadastrado.

---

## 10. Pedidos (vendas) — `orders/search` (#23, #38)

`GET /orders/search?seller={id}&order.status={status}&sort=date_desc` traz os pedidos do vendedor.
Ao contrário de `/items/search` (que só devolve IDs), aqui `results[]` já vem com o pedido completo
— `order_items[]` (cada um com `item.id` = o MLB vendido, `quantity`, `unit_price`), `status`,
`date_created`, `total_amount` e `shipping.id` — então não precisa de um segundo GET
por pedido, como precisaria em `/items`. Implementado em `buscarPedidosMercadoLivre()`
(`utils/mercadoLivre.ts`), chamado por `sincronizarVendasML()` (`services/vendas.ts`).

**Status usados:** só `paid` e `cancelled` são buscados (dois GETs separados, `order.status` filtra
no servidor). Os demais (`confirmed`, `payment_required`, etc.) são etapas intermediárias do
checkout, sem baixa de estoque nem relevância para o financeiro — ficam de fora.

**O `orders_v2` não filtra status** (#55, corrigido em 02/10/2026): a notificação chega já na
criação do pedido, ainda em `confirmed`/`payment_required`/`payment_in_process`. Antes
`statusVendaDoPedido()` tratava tudo que não fosse `cancelled` como pago, e o webhook baixava
estoque de pedido não pago. Hoje o mapeamento é explícito — `paid` e `partially_refunded` → `pago`;
`cancelled` e `invalid` → `cancelado`; qualquer outro status → nada é gravado (a notificação fica
`ignorada` na auditoria e o pedido entra quando chegar a notificação de `paid`).
Um pedido que chega `cancelled` depois de pago **devolve o estoque** pelo próprio `orders_v2`
(`reverterBaixaEstoque()`), não só pelo tópico `payments` — cancelamento sem estorno de pagamento
só aparece aqui. Baixa e devolução rodam numa transação junto com o guard
`baixa_estoque_aplicada_venda`, então o mesmo cancelamento chegando pelos dois tópicos devolve uma
vez só.

**Endereço vem do envio, não do pedido** (verificado na conta real em 24/11/2026). `order.shipping`
traz só `{ "id": ... }` — `receiver_address` não vem, e todas as vendas ficavam sem cidade/UF. A região
sai de `GET /shipments/{id}` (com `x-format-new: true`) em `destination.shipping_address`:
`city.name` ("Ribeirão Preto") e `state.id` ("BR-SP", que `extrairUF()` reduz a "SP"). Implementado em
`gravarRegiaoDaVenda()` (`services/vendas.ts`), chamado em `processarPedidoVenda()` só enquanto
`estado_venda` estiver vazio (um GET por venda, uma vez). Pedido sem Mercado Envios tem
`shipping.id = null` e fica sem região — por isso as colunas continuam nulas.
**LGPD:** o envio traz rua, número e CEP, mas só cidade e UF são gravadas — é o que o relatório por
região usa (finalidade e necessidade, art. 6º).

**Alcance histórico: o que a API tem, e só isso.** Medido na conta real em 03/09/2026 —
`/orders/search` devolveu 347 pedidos, o mais antigo de 05/09/2025. Pedir
`order.date_created.from=2023-01-01` não muda o total, e as janelas de 2024 e do primeiro semestre
de 2025 voltam `total: 0`. Ou seja, **não há paginação nem filtro que revele pedidos mais antigos**:
o histórico disponível é de aproximadamente um ano. O `offset` também não é o limitante aqui (o
total cabe folgado abaixo de 1000), mas vale lembrar que os endpoints de busca do ML param em
`offset` 1000 — acima disso é preciso fatiar por data.

**Três formatos de `codigo_anuncio_item` para o mesmo MLB.** O pedido só traz `item.id` (o MLB) e,
quando o anúncio usa variação nativa, `item.variation_id`. Já a sincronização de anúncios grava o
código conforme o agrupamento que escolheu (ver seção 7): membro de família → MLB puro; anúncio
avulso → `MLB…-UNICO`; variação nativa → `MLB…-VAR-{variation_id}`. Procurar só pelo MLB puro,
como se fazia antes, **errava todo anúncio avulso**. `codigosPossiveisDoItem()`
(`services/vendas.ts`) tenta os três.

**`/users/{id}/items/search` não devolve anúncios encerrados.** Mesmo passando `status=closed`
explicitamente, a resposta vem com `total: 0` (medido na conta real em 03/09/2026, com 88 IDs no
total entre `active` e `paused`). Só que os pedidos históricos apontam justamente para esses
encerrados: dos 81 MLBs distintos vendidos, 78 estavam `closed` e não voltavam em busca nenhuma —
o `GET /items/{id}` direto continua funcionando para eles. Como `venda_item.id_anuncio_item` é
obrigatório, o item era descartado e a venda ficava invisível no financeiro (8 vendas visíveis de
350 gravadas). Por isso `processarPedidoVenda()` chama `importarAnuncioVendidoML()`
(`services/anuncios.ts`) quando o MLB não existe localmente: busca o item avulso e o persiste como
anúncio importado encerrado, sem produto vinculado. A limpeza de anúncios importados obsoletos no
fim de `sincronizarAnunciosML()` passou a **preservar anúncios com venda registrada** — sem isso
ela apagaria exatamente esses (e o `DELETE` nem chegaria a passar, porque o cascade em
`anuncio_item` esbarra no FK de `venda_item`).

**Vínculo com o anúncio local.** Pedido de um item que nem o `GET /items/{id}` devolve ainda grava a
venda, mas sem aquele `venda_item` — e entra na lista de avisos devolvida por
`POST /vendas/sincronizar-ml`, para não desaparecer em silêncio.

**Baixa de estoque é idempotente por venda, não por item.** `venda.baixa_estoque_aplicada_venda`
vira `true` num único `UPDATE ... WHERE baixa_estoque_aplicada_venda = false`; só quando esse
`UPDATE` afeta uma linha é que o estoque é decrementado. Rodar o sync de novo sobre o mesmo pedido
não desconta o estoque outra vez. Pedido cancelado **não** estorna estoque já baixado — é uma regra
futura, fora do escopo de #38 (o pedido só some do que entra no financeiro, porque `/financeiro`
ignora venda com `status_venda = 'cancelado'`).

**Comprador** vem em `pedido.buyer` — `nickname` é público e quase sempre presente; `first_name`/
`last_name` dependem do cadastro do comprador no ML e podem faltar por privacidade. Por isso
`venda` grava os dois em colunas separadas (`nome_comprador_venda`, `apelido_comprador_venda`) em
vez de compor um único "nome" — a tela de detalhe da venda cai para o nickname quando o nome
completo não vem. **Também não verificado contra um pedido real ainda.**

**Cancelar uma venda não entregue: `POST /orders/{id}/feedback` com `fulfilled: false`
(21/10/2026, testado e confirmado na conta real).** Não existe rota de cancelamento direta
(`POST /orders/{id}/cancel` → `404`; `PUT /orders/{id}` vazio → `403 not_owned_order`). O caminho
oficial do vendedor para cancelar uma venda que ainda não foi entregue é o **feedback de "operação
não concretada"**:

```json
POST https://api.mercadolibre.com/orders/{order_id}/feedback
{
  "fulfilled": false,
  "rating": "neutral",
  "message": "Operação não concretada",
  "reason": "OTHER_MY_RESPONSIBILITY",
  "restock_item": false
}
```

Efeitos confirmados em 21/10/2026 (pedidos `2000019108245174` e `2000018835494132`, venda de
teste R$ 167,90 e R$ 300): retorna `201` com o feedback (`status: "hidden"`), o `payments`
correspondente passa a `refunded` (o pagamento é estornado automaticamente) e o pedido muda para
`status: "cancelled"` com `cancel_detail.requested_by = "seller"`. Como `sincronizarVendasML` busca
só `paid` e `cancelled` (acima), o pedido deixa de chegar como pago e a venda local não renasce
como faturamento — exatamente o que impede o "apagar no banco sem cancelar no ML" de voltar a
nascer na sincronização seguinte.

Regras do payload (documentação oficial de feedback sobre a venda):

- `fulfilled` (obrigatório): `true`/`false`. Com `false` o vendedor qualifica a operação como não
  concretada e o ML devolve o pagamento ao comprador.
- `rating` (obrigatório): `negative` ou `neutral` quando `fulfilled: false`; `positive` quando
  `true`.
- `message` (obrigatório): texto curto (até 160 caracteres).
- `reason` (obrigatório só com `fulfilled: false`): motivos do vendedor — `OUT_OF_STOCK`,
  `SELLER_REGRETS`, `BUYER_REGRETS`, `BUYER_DID_NOT_ANSWER`, `UNAVAILABLE_PRODUCT`,
  `OTHER_MY_RESPONSIBILITY`, `OTHER_THEIR_RESPONSIBILITY`, entre outros (lista completa na doc de
  "Feedback de una venta").
- `restock_item` (só vendedor, com `fulfilled: false`): `true` repõe o item; a única restrição é o
  item não estar `closed`.
- Feedback só pode ser dado **uma vez** por pedido; depois o POST responde `400`. Depois que o
  pedido expira também não dá mais (erro `not_fulfilled_feedback_in_order_expired`).

**A funcionalidade não existe no sistema — deve ser implementada.** Hoje o sistema **não** tem
nenhuma forma de o usuário cancelar uma venda do ML que ainda não foi entregue: `cancelarVendaManual`
restringe a venda manual (`origem_venda = 'manual'`), porque venda do ML é só leitura localmente
(sincroniza o que o ML informa). Não há chamada ao `POST /orders/{id}/feedback` em lugar nenhum.
O que existe é o **sentido oposto**: quando o pedido chega `cancelled` pelo webhook/sync,
`processarPedidoVenda()` grava `status_venda = 'cancelado'` e reverte o estoque
(`reverterBaixaEstoque`) — ou seja, o sistema *reflete* cancelamentos feitos fora dele, não os
*causa*. Fica como próxima feature: um botão/ação "Cancelar venda não entregue" na tela de detalhe
da venda (ML) que chame `POST /orders/{id}/feedback` com `fulfilled: false` + motivo e depois
reespere o reflexo do `orders_v2` (o mesmo caminho de `processarPedidoVenda`), em vez de editar a
venda localmente à mão.

**Custo por item de venda** (`venda_item.custo_venda_item`) é `produto.custo_produto × quantidade`
no momento do sync — não é recalculado depois se o custo do produto mudar. Item cujo `id_produto`
não tinha custo cadastrado grava `custo_venda_item = null`; `/financeiro` trata isso como custo zero
mas sinaliza a quantidade de itens nessa situação (`itens_com_custo_ausente`), em vez de esconder a
lacuna atrás de um lucro que parece exato. Como boa parte dos anúncios importados por venda nunca
vai ter produto do sistema vinculado, o aviso pode ser dispensado por anúncio
(`anuncio_item.ignorar_custo_anuncio_item`, `PATCH /api/financeiro/custos/anuncio-item/:id/ignorar`)
— por anúncio e não por linha de venda, porque o mesmo MLB reaparece em dezenas de pedidos. Dispensar
não altera número nenhum: o item continua no faturamento e no lucro com custo zero.

**Correções de 11/11/2026 (auditoria por leitura de código, sem conferência contra a API):**

- **Custo gravado não é reescrito.** Reprocessar um pedido só preenche `custo_venda_item` que está
  nulo (`coalesce` no upsert de `processarPedidoVenda`). Antes cada sincronização trocava o custo
  histórico pelo custo atual do produto e apagava o custo estimado no Financeiro.
- **Venda cancelada não volta a "pago".** O estorno chega pelo tópico `payments` e cancela a venda;
  se o pedido continuar `paid` em `/orders`, a sincronização seguinte reabria a venda e baixava o
  estoque de novo. `upsertVenda()` agora mantém `cancelado`.
- **Custo e estoque seguem `anuncio_item.id_produto`**, não `anuncio.id_produto`. "Vincular" um
  anúncio importado de item único grava o produto também no item e preenche o custo das vendas sem
  custo (`vincularAnuncio()`); com mais de um item o vínculo fica só na raiz.
- **Venda manual limita o anunciado.** Depois de registrar ou editar venda manual,
  `limitarEstoqueAnunciadoAoProduto()` manda `available_quantity` = estoque do produto para os
  anúncios dele que anunciavam mais do que sobrou (0 faz o ML pausar o item).
- **A edição só manda preço e estoque que mudaram** (`precoEEstoqueAlterados()`): reenviar o estoque
  local numa edição de descrição sobrescrevia o estoque real do ML. Preço alterado ainda leva a
  quantidade junto, pela regra da automação de preços (seção 3).
- **Sincronização completa respeita o agrupamento local.** Como `/items/search` não devolve
  encerrados, família criada aqui com um membro só no ar era reclassificada como avulso e duplicada.
  Agora família local é ressincronizada pelos próprios itens e avulso local nunca entra em família.
  Item que sumiu da resposta e tem venda vira `encerrado` em vez de ser apagado.
- **Item excluído no ML só com `404` ou `sub_status` `deleted`** no `GET /items/{id}` — o multiget
  descarta qualquer resposta diferente de 200, e um erro passageiro apagava o registro local.

O que continua em aberto (tarifa no lucro, endereço do pedido, fuso, entre outros) está na nota
"Pendências da integração com o Mercado Livre" do vault do projeto.

---

## 11. Notificações (webhooks) — `orders_v2`, `items`, `items_prices`, `payments`, `shipments` (#43, #44)

Uma **única URL de callback por aplicação**, cadastrada no painel "Minhas aplicações" (não por
tópico) — os tópicos que ela recebe são marcados em checkboxes na mesma tela. O corpo é sempre o
mesmo formato, qualquer que seja o tópico, e **não traz os dados do recurso**, só a referência:

```json
{
  "_id": "...",
  "resource": "/orders/2000003508...",
  "user_id": 123456,
  "topic": "orders_v2",
  "application_id": 123456,
  "attempts": 1,
  "sent": "2026-...",
  "received": "2026-..."
}
```

É preciso um `GET {resource}` separado (com o access token do vendedor) para obter o conteúdo —
`buscarPedidoMercadoLivrePorId()` para `orders_v2`, o multiget de `buscarAnunciosEmLoteMercadoLivre()`
(via `sincronizarAnuncioIndividual()`) para `items`/`items_prices`.

**Tópicos relevantes ao projeto e o que dispara cada um:**

| Tópico | Cobre | Tratado como |
| --- | --- | --- |
| `orders_v2` | Pedido criado ou mudou de status (inclui `paid`, `cancelled`) | processa: reaproveita `processarPedidoVenda()`, o mesmo pipeline do sync manual (`services/vendas.ts`) |
| `items` | Qualquer mudança de estado do item — inclusive **unilaterais do próprio ML**: pausa automática por `available_quantity = 0` (e reativação ao repor estoque), pausa preventiva por "alteração incomum de preço", moderações, e a **exclusão** do item | processa: `removerAnuncioExcluidoNoML()` e, se o item continua existindo, `sincronizarAnuncioIndividual()` |
| `items_prices` | Criação/alteração/exclusão do preço do item | processa: igual a `items` |
| `shipments` | Mudança de status de envio | avisa "Pronto para enviar" uma vez por envio (30/11/2026). A situação não é gravada: `GET /api/vendas/envios` lê na hora `/shipments/{id}` e o prazo em `/shipments/{id}/sla` (`expected_date`); `pending`/`buffered` traz o dia de liberação em `lead_time.buffering.date` |

Não existe um tópico dedicado a "automação de preço pausada" (ex.: um `item_price_automation`) — o
sinal chega pelos dois tópicos acima (`items` para o status, `items_prices` para o valor).

**Tópico `user-products-families` (21/10/2026).** Renomear um anúncio User Products gera
notificação com `topic: "user-products-families"`. O sistema não o trata (cai fora dos
`TOPICOS_PROCESSADOS` e vai para a auditoria como ignorada, com o detalhe "Tópico
'user-products-families' não é tratado por este sistema") — as mudanças da família que importam
(nome e ficha dos itens) já chegam sincronizadas pelos tópicos `items`/`items_prices`. Cuidado:
o `resource` do tópico é `/sites/MLB/user-products-families/{id}` (às vezes com o prefixo do site
`GBL`), e esse id **não casa** com o `family_id` numérico dos itens (ex.: notificação
`/sites/MLB/user-products-families/1671798930601619` para itens de `family_id` 6352005783006928) —
não dá para casar a notificação com o grupo local por esse id.

**Item excluído no ML (`items`).** Um anúncio pode sair do ML sem passar pelo botão de excluir daqui:
o vendedor apaga pelo site, ou o ML descarta sozinho um item encerrado antigo. Ressincronizar não
resolve — o registro local ficaria para sempre como encerrado apontando para um item inexistente.
Por isso `processarItem()` chama `removerAnuncioExcluidoNoML()` **antes** de ressincronizar; ela
reconhece os dois casos pelo mesmo multiget do sync: item apagado volta com `"deleted"` em
`sub_status` (ver seção 2.1), item já descartado de vez não volta (o multiget só entrega `status_code 200`).
Em anúncio de família só o membro notificado é removido (`anuncio_item`); o pai cai apenas quando era
o último MLB do grupo. Membro ou anúncio **com venda registrada** não é removido do local: o pai é
**arquivado** (`arquivado_anuncio`, some da listagem e resta no financeiro), pela mesma regra do
`excluirAnuncio()` (seção 2.1, 21/10/2026).

**Requisitos técnicos da URL de callback:** HTTPS obrigatório (mesma exigência do redirect URI do
OAuth). A documentação **não é consistente** quanto ao timeout aceito antes de reenvio/desativação
por "fallback" — uma página fala em responder em até 20s, outra em ~500ms. Por isso a implementação
trata a resposta como o ponto crítico: `receberEvento()` (`controllers/integracoesMercadoLivre.ts`)
manda o `200` **antes** de processar, e só então chama o processamento — nunca bloqueia a resposta
numa chamada à API do ML. Processamento é inline (não enfileirado): volume esperado é baixo e o
trabalho por notificação é pequeno.

**Validação de origem.** O ML não assina o payload, então qualquer um pode fazer `POST` na rota. A
defesa tem duas camadas: (1) `user_id`/`application_id` do payload são comparados com o que está
gravado em `token_mercado_livre`/`configuracao_sistema` antes de processar — notificação de outra
conta é ignorada; (2) mesmo que os IDs sejam forjados, o `GET {resource}` usa o **nosso** access
token, que só enxerga os recursos do vendedor conectado — um `resource` de outra conta simplesmente
falha na busca, não vaza dado de terceiro.

**Auditoria.** Toda notificação recebida (payload bruto, resultado — `processada`/`ignorada`/`erro`
— e o detalhe) é gravada em `notificacao_mercado_livre`
(`GET /api/integracoes/mercado-livre/eventos`, autenticado) — o ML não garante entrega única nem
ordem, e pode reenviar a mesma notificação; sem esse histórico não haveria como investigar depois.

**Implementado no projeto:** `POST /api/integracoes/mercado-livre/eventos` (pública, sem
`exigirAutenticacao` — o ML não manda cookie de sessão, igual à `/api/anuncios/callback` do OAuth) e
`GET /api/integracoes/mercado-livre/eventos` (autenticada). Lógica em
`services/integracoesMercadoLivre.ts`.

**Proteção do endpoint público (#49, 02/10/2026).** A rota é a única que continua acessível de fora
quando o sistema fica restrito à rede local, então:

- **Segredo no caminho.** A URL de notificações é sempre `.../eventos/{segredo}`. O segredo
  (`configuracao_sistema.segredo_webhook_ml_configuracao_sistema`) é gerado sozinho na primeira
  consulta depois de salvas as credenciais do app e não muda mais; Configurações > Conexões >
  "URL de notificações" o mostra para colar no painel do ML. Caminho errado responde `404` sem
  gravar auditoria nem chamar a API do ML.
- **Verificação no app.** `GET /applications/{client_id}` (com o token da conta conectada; sem
  token responde erro) devolve `notifications_callback_url` e `notifications_topics`. A tela de
  Configurações compara a URL cadastrada com a nossa e lista os tópicos processados
  (`orders_v2`, `items`, `items_prices`, `payments`) que não estiverem marcados.
- **Transição.** `/eventos` sem segredo continua aceito até a URL protegida ser confirmada
  (`webhook_ml_confirmado_em_configuracao_sistema`) — pela verificação acima ou pela primeira
  notificação recebida no caminho protegido. Daí em diante só o caminho com segredo. Assim a troca
  no painel do ML não perde nenhuma notificação.
- **Limite global** de 120 notificações por minuto (não por IP: o ML entrega de vários endereços, e
  o IP que chega ao backend é o do proxy). Acima disso responde `429`, que o ML trata como falha de
  entrega e reenvia depois.
- **Expurgo** de `notificacao_mercado_livre` com mais de 90 dias, na subida do backend e depois uma
  vez por dia (`iniciarExpurgoNotificacoes()`).
- **Fica para o proxy do host** (fora do repositório): liberar para a internet só
  `location = /api/integracoes/mercado-livre/eventos/...` com método `POST` — ver
  `documentação/exposicao-publica-do-webhook-do-mercado-livre.md`.

A URL de callback cadastrada no painel do app precisa apontar para
`.../api/integracoes/mercado-livre/eventos` (não para `/api/anuncios/notificacoes`, caminho que
nunca teve rota nenhuma no backend). Ver #43. Cadastrada em 02/09/2026; a partir daí os tópicos
começaram a chegar de fato (`items`, `orders_v2`, `payments`, `shipments` e `public_candidates`,
esse último não solicitado e ignorado).

### `payments` — outra API, outro domínio (#44)

O tópico `payments` **não é do Mercado Livre**: o recurso vive na API do **Mercado Pago**, em outro
domínio. O access token do vendedor é o mesmo, a URL base não:

- `resource` chega como `/collections/{id}` — o id da collection **é** o id do pagamento
- o GET correspondente é `https://api.mercadopago.com/v1/payments/{id}`; montar `/v1/payments` sobre
  `api.mercadolibre.com` devolve 404

O vínculo com o pedido do marketplace vem no objeto `order`, **não** num `order_id` de topo —
verificado contra a API com um pagamento real da conta conectada (02/09/2026):

```json
{
  "id": 174173829021,
  "status": "approved",
  "status_detail": "accredited",
  "order": { "id": "2000018064235188", "type": "mercadolibre" },
  "operation_type": "regular_payment"
}
```

Esse `order.id` é exatamente o valor gravado em `venda.cod_venda` — confirmado contra o banco de
produção, onde ele casa com a venda correspondente. Pagamento sem `order` é cobrança avulsa do
Mercado Pago, sem pedido do Mercado Livre: ignorado.

**Regra de reversão.** Só `status` `refunded` e `charged_back` devolvem mercadoria ao estoque
(`reverterBaixaEstoque()` em `services/vendas.ts`, espelho de `aplicarBaixaEstoque()` com o guard
invertido, e a venda passa a `cancelado`). `in_mediation` é auditado sem reverter nada — a mediação
pode terminar sem estorno, e reverter cedo demais devolveria ao estoque uma peça que ainda está com
o comprador. Os demais status não exigem ação.

Este tópico é complementar a `orders_v2`, não redundante: o pedido também acaba virando
`cancelled` lá, mas mais tarde e sem o motivo granular (estorno voluntário × chargeback × mediação).

---

---

## 12. Exigências de publicação que o projeto ainda não cobre (03/09/2026)

Apareceram juntas ao tentar publicar em categoria de vestuário, e nenhuma delas vem de
`GET /categories/{id}/attributes` com `tags.required` — por isso `filtrarAtributosRelevantesML()`
(`controllers/categorias.ts`, filtra por `required || allow_variations`) não as traz e o cadastro
nem pergunta por elas:

- **`SIZE_GRID_ID` (`Attribute [SIZE_GRID_ID] is missing`)** — guia de tamanhos, obrigatório em
  categorias de moda. Não é um valor digitável: é o id de uma tabela de medidas criada na conta do
  vendedor (API de tabela de medidas; em TOPS/BOTTOMS só grades `SPECIFIC`). Publicar com ele exige
  ainda `SIZE_GRID_ROW_ID` na linha do item, senão o erro vira `missing.fashion_grid.grid_row_id.values`.
- **`SELLER_PACKAGE_HEIGHT/WIDTH/LENGTH/WEIGHT`** — dimensões (cm) e peso (g) da embalagem. A doc do
  ML os descreve como opcionais "que podem virar obrigatórios sem aviso" e exigidos por categoria no
  fluxo ME2 — daí não terem tag `required` na categoria e mesmo assim reprovarem a publicação. Em
  ME1 o equivalente é `shipping.dimensions`.

**Embalagem: resolvida em 03/09/2026, no produto — não na categoria.** O ML devolve
`SELLER_PACKAGE_*` entre os atributos da categoria, mas a medida da caixa é do **produto físico**: a
mesma categoria tem produtos de tamanhos diferentes, e tratá-la como atributo de categoria faria o
campo só existir onde a categoria tivesse sido importada. Viraram quatro colunas em `produto`
(`altura/largura/comprimento/peso_embalagem_produto`, cm e g), editáveis no cadastro do produto e no
cartão "Dados do Produto" da tela de anúncio (com gravação automática, via `embalagem` no
`PATCH /api/produtos/:id/dados-anuncio`). `atributosEmbalagemML()` (`services/anuncios.ts`) as monta
como `value_name` `"30 cm"`/`"500 g"` no payload. `filtrarAtributosRelevantesML()` passou a
**barrá-las** explicitamente, e a reimportação apaga o vínculo criado enquanto elas eram tratadas
como atributo de categoria.

Não existe "produto sem embalagem": o que o ML mede é o **pacote como ele vai ser postado** — caixa,
saco plástico ou envelope. Roupa dobrada num saco tem as três dimensões como qualquer outra coisa, e
a altura é a espessura do pacote (uns 3 cm, não 0). O ML usa essas medidas para escolher a faixa de
frete, então um envelope achatado sai mais barato que uma caixa do mesmo peso; declarar medida de
caixa num pacote que é envelope encarece o frete à toa.

**Não são exigidas localmente**, de propósito. O ML só as cobra em parte das categorias — é o fluxo
de envio que pede dimensão, e no site elas são pedidas na etapa de frete (ou reaproveitadas de uma
embalagem já cadastrada na conta), o que é por que dá para publicar pelo site sem digitá-las. Como
não há como saber de fora qual categoria cobra, uma obrigação local bloquearia a publicação onde o
ML não pediria nada: quem decide é o `POST /items/validate`, que desde 03/09/2026 roda antes de toda
publicação.

`shipping` (ME1/ME2) e `sale_terms` (garantia) seguem fora do payload.

---

## 13. Tabela de medidas / guia de tamanhos (09/09/2026)

Resolvido — categoria de moda publica pelo sistema desde 09/09/2026. O que se sabe da API, tudo
verificado contra a conta real (`seller_id` 639579265) a partir do servidor:

**Quando o ML cobra.** Quando `GET /categories/{id}/attributes` traz o atributo `SIZE_GRID_ID`. Ele
vem com a lista de **tags vazia** (e `SIZE_GRID_ROW_ID` vem `hidden` + `variation_attribute`), então
não é "required" para ninguém que leia só as tags — e é por isso que
`filtrarAtributosRelevantesML()` nunca os importou para a categoria local. A categoria também é
`"vertical": "apparel"` e tem um atributo com a tag `grid_template_required` (em Calças, o `GENDER`).

**O que o payload precisa carregar** (nível do item; em família, por membro, porque cada membro é um
`POST /items` próprio):

```json
{ "id": "SIZE_GRID_ID",     "value_name": "3622900"   }
{ "id": "SIZE_GRID_ROW_ID", "value_name": "3622900:6" }
```

Medido com `POST /items/validate` no mesmo payload de calça, variando só isso:

| payload | resposta |
|---|---|
| sem os dois | `400 missing.fashion_grid.grid_id.values` — *Attribute [SIZE_GRID_ID] is missing* |
| só `SIZE_GRID_ID` | `400 missing.fashion_grid.grid_row_id.values` |
| os dois | erro de grade some |

**Achar as grades da conta**: `POST /catalog/charts/search`.

```json
{ "domain_id": "PANTS", "site_id": "MLB", "seller_id": 639579265,
  "attributes": [ { "id": "GENDER", "values": [{ "name": "Feminino" }] },
                  { "id": "BRAND",  "values": [{ "name": "Genérica" }] } ] }
```

- `domain_id` vai **sem o prefixo do site** — `"PANTS"`, não `"MLB-PANTS"`; com prefixo o ML
  concatena de novo e responde `400 chart_not_available_for_invalid_domain: Domain MLB-MLB-PANTS not
  active`. O domínio sai de `GET /categories/{id}` → `settings.catalog_domain`.
- Os filtros são obrigatórios e são exatamente os atributos com a tag **`grid_filter`** da categoria
  (em Calças: `BRAND` e `GENDER`). Faltando um: `400 filters_validation_error /
  required_filter_missing`. `AGE_GROUP` também é `grid_filter` na ficha, mas vem `hidden`+`read_only`
  e não entra.
- Lista vazia **não é erro**: quer dizer que a conta não tem grade para aquele filtro (aí só criando
  uma, pelo site do ML ou por `POST /catalog/charts`).
- A resposta já traz as linhas: `rows[].id` no formato `"<chart_id>:<n>"`, com `SIZE` (tamanho da
  etiqueta), `FILTRABLE_SIZE` e as medidas (`HIP_CIRCUMFERENCE_FROM/TO`, `GARMENT_HIP_WIDTH_FROM/TO`...).
  `GET /catalog/charts/{chart_id}` devolve a mesma coisa para uma grade só.
- `GET /domains/MLB-PANTS/technical_specs?section=GRIDS` (aqui **com** prefixo) mostra a ficha dos
  filtros da grade. Exige token: sem ele responde `403 PA_UNAUTHORIZED_RESULT_FROM_POLICIES`.

**Os filtros do item têm de bater com os da grade.** Publicar um item `GENDER: Masculino` apontando
para uma grade criada com `GENDER: Feminino` responde `400 invalid.fashion_grid.attributes.values` —
*Attribute [GENDER] is not valid*, sem dizer o que diverge. `resolverLinhasGradeAnuncio()` compara
os dois antes de chamar o ML e diz qual atributo não bate.

**Criar tabela (`POST /catalog/charts`).** A conta cria pelo site do ML ou pela tela
`/anuncios/tabelas-medidas` do sistema. O que a API cobra:

- A ficha que diz quais colunas a tabela tem é um **POST**: `POST
  /domains/{dominio}/technical_specs?section=grids`, com `{"attributes":[{"id":"GENDER","value_name":"Masculino"}]}`.
  O corpo **tem de usar `value_name`** — com `values: [{name: ...}]`, ou vazio, o ML responde
  `200` com `{}`, sem erro nenhum. Os valores possíveis do gênero não saem daí: saem de
  `GET /categories/{id}/attributes`, no atributo com tag `grid_template_required`.
- Em `MLB-PANTS` a ficha traz `SIZE` (tag `main_attribute_candidate`, o tamanho da etiqueta),
  `FILTRABLE_SIZE` (`read_only` — não enviar, o ML deriva) e ~24 medidas em pares `_FROM`/`_TO`;
  só duas são `required`: `HIP_CIRCUMFERENCE_FROM` (corpo) e `GARMENT_HIP_WIDTH_FROM` (peça).
  As medidas são `number_unit` e vão como `"88 cm"`.
- Payload: `names` (por site), `domain_id` sem prefixo, `site_id`, `type: "SPECIFIC"`,
  `measure_type` (`BODY_MEASURE`/`CLOTHING_MEASURE`/`MIXED_MEASURE`), `main_attribute`
  (`[{site_id, id}]`), `attributes` (os `grid_filter`/template, no nível da tabela) e `rows`
  (as colunas `required` de cada linha).
- **Uma tabela por gênero**: o gênero é atributo da tabela, e o ML recusa item cujo gênero não bata
  (ver acima). Não existe "reaproveitar" a mesma tabela em outro gênero — o que se faz é criar
  outra com as mesmas linhas, que é o botão "copiar tamanhos" da tela.
- `FILTRABLE_SIZE` ("Equivalências") é **obrigatório em toda linha**, apesar de a ficha marcá-lo
  `read_only`/`hidden`: sem ele a criação responde `400 required_row_attribute_not_found` —
  *Required attribute FILTRABLE_SIZE was not found in row SIZE 38*. É lista fechada (32, 34, 36…),
  então o tamanho da etiqueta que não estiver nela precisa de uma equivalência escolhida à mão.
- `main_attribute` é **objeto**, não array. Com `[{...}]` (como aparece num exemplo da doc) o ML
  responde `400 Cannot deserialize value of type ChartMainAttribute from Array value`.

**Listar, excluir, editar.** `POST /catalog/charts/search` sempre exige os filtros — não existe
"todas as tabelas do vendedor", e por isso a tela varre gênero a gênero. `DELETE
/catalog/charts/{id}` e `PUT /catalog/charts/{id}` **existem** (respondem `chart_not_found` para id
inexistente, enquanto rota inexistente responde outra coisa), embora a página "Gerenciar tabela de
medidas" da doc só descreva criar e acrescentar linha (`POST /catalog/charts/{id}/rows`). O DELETE
responde 200 na hora e remove de forma assíncrona: o ML confere antes se a tabela está vinculada a
algum anúncio, ela sai da busca com `chart_status: "INACTIVE"` (o GET direto continua devolvendo) e,
*"se ainda estiver lá depois de 24 horas, é porque está vinculada a um ou mais anúncios"*. A tabela
recém-criada **não aparece na busca imediatamente**: medido, entra entre 0 e 5 segundos depois do
POST (o `GET /catalog/charts/{id}` já a devolve em t+0). A tela mostra na hora a que o POST
devolveu e recarrega a lista depois de alguns segundos. Criar,
listar e excluir foram verificados de ponta a ponta em 09/09/2026 (duas tabelas de teste criadas e
excluídas).

**O que o PUT edita e o que ele não edita** (medido em 16/09/2026, três tabelas de teste criadas,
editadas e excluídas). Ao contrário do que esta seção dizia antes, editar linha **existe** — a doc
oficial só não descreve:

- `PUT /catalog/charts/{id}` com `{"names": {"MLB": "novo nome"}}` renomeia. Funciona sozinho.
- `PUT` com `attributes` no corpo é recusado com `400 chart_attributes_edition_error` — *"Chart's
  general attributes cannot be edited"*. Ou seja: **o gênero de uma tabela é imutável**, o que
  mantém de pé a regra de uma tabela por gênero. Mandar de volta o corpo que o GET devolveu falha
  por isso: tem de se remover `attributes` antes.
- `PUT` com `{"rows": [...]}` edita as medidas, e é **parcial**: as linhas não enviadas ficam como
  estão. Cada linha precisa do seu `id` (`"<chart_id>:<n>"`).
- Dentro da linha, o atributo principal (`SIZE`) **não pode ir junto**: `400
  row_main_attribute_edition_error` — *"cannot be edited because it is a main attribute"*. Então
  muda-se a medida de um tamanho, nunca o tamanho em si. Sem o `id` da linha, o ML entende que são
  linhas novas e responde `400 main_attribute_value_unique_error` (tamanho duplicado).
- `POST /catalog/charts/{id}/rows` acrescenta **uma** linha, e o corpo é a linha crua —
  `{"attributes": [...]}`, com `SIZE` e `FILTRABLE_SIZE` dentro. `{"rows": [...]}` responde
  `400 attributes: must not be empty` e um array responde erro de desserialização.
- **As medidas têm de ser únicas entre as linhas**: repetir o valor de uma coluna em dois tamanhos
  dá `400 duplicated_measure_value`. Faz sentido (dois tamanhos com o mesmo quadril não são dois
  tamanhos), mas pega quem copia uma linha para criar outra.
- **Apagar linha não existe**: `DELETE /catalog/charts/{id}/rows/{rowId}` responde `404 resource not
  found`. Tirar um tamanho da tabela exige recriar a tabela.

Resumindo o que dá e o que não dá: renomear sim, corrigir medida sim, acrescentar tamanho sim;
mudar o tamanho de uma linha não, apagar uma linha não, trocar o gênero não.

**Reverificado ponta a ponta em 02/10/2026, numa conta de teste do ML, pelo próprio sistema:**
categoria Calças (`MLB188065`, domínio `MLB-PANTS`) → família de teste 36/38/40 → tabela criada por
`criarGradeDaConta()` (feminina; obrigatórias `HIP_CIRCUMFERENCE_FROM` e `GARMENT_HIP_WIDTH_FROM`,
lista `FILTRABLE_SIZE`) → `buscarSituacaoGradeAnuncio()` a encontrou ~8 s depois → família
publicada **sem informar linha**, e cada membro saiu com `SIZE_GRID_ROW_ID` deduzido do `SIZE`
(36→`:1`, 38→`:2`, 40→`:3`) → preço, pausa e encerramento confirmados no ML. Na tabela, pela API:
renomear `200`, corrigir medida de uma linha `200`, acrescentar tamanho 42 `201`, trocar o gênero
`400 chart_attributes_edition_error` — igual ao medido em 16/09. Excluir respondeu com o aviso de
remoção assíncrona.

Reativar logo depois de publicar pode **não** ativar: o `PUT` com `status: active` responde `200`
com o aviso *"Item pause by seller has been removed, but item remains paused due to pending
pictures"* e o item fica `paused` com `sub_status: ["picture_download_pending"]` até o ML terminar
de baixar as fotos — ele ativa sozinho. Não é recusa; o sistema mostra o aviso traduzido.

**Como o sistema faz.** `GET /api/anuncios/grades?ids=<produtos>` responde se a categoria exige
grade, quais filtros ela usa (com o valor lido do produto), o que falta preencher e as grades da
conta com suas linhas — `buscarSituacaoGradeAnuncio()` em `services/anuncios.ts`. A tela de criação
mostra o cartão "Tabela de Medidas" só quando `exige_grade`, escolhe sozinha a única tabela quando
só há uma e casa a linha de cada variação pelo atributo `SIZE` do produto. Na publicação,
`resolverLinhasGradeAnuncio()` refaz a checagem: sem grade em categoria que exige, o erro sai daqui
com texto explicando; a linha informada é conferida contra a grade e, quando não vem, é deduzida do
tamanho. Os dois códigos ficam gravados em `anuncio_item.codigo_grade_ml` /
`codigo_linha_grade_ml`. **Criar grade pelo sistema (`POST /catalog/charts`) continua fora** — a
conta cria pelo site do ML; ver issue #48.

## 14. Nota fiscal do Faturador e etiqueta de envio (#45, 02/10/2026)

Verificado contra a conta real em 02/10/2026, com GETs só de leitura em três pedidos pagos.

**A Modamym emite nota só pelo Faturador do ML** — não há upload de XML de NF-e emitida fora. Por
isso `GET /packs/{pack_id}/fiscal_documents`, que a issue previa, **não serve**: é o recurso de quem
envia a própria nota ao ML, e respondeu `404` em todos os pedidos, inclusive nos que tinham nota.

**Nota do Faturador:**

- `GET /users/{user_id}/invoices/orders/{order_id}` — `404` enquanto a nota não foi emitida (estado
  normal, não erro). Emitida, devolve `id`, `status` (`authorized` quando a SEFAZ autorizou),
  `invoice_number`, `invoice_series`, `pack_id`, `shipment` e `attributes`, que traz
  `danfe_location` e `xml_location`.
- `danfe_location` é um caminho relativo da API —
  `/users/{user_id}/invoices/sites/MLB/documents/danfe/{invoice_id}` — e o `GET` nele devolve o
  **PDF** (começa com `%PDF-`), embora com `Content-Type: application/json`. O backend serve como
  `application/pdf`. `xml_location` (`/users/{user_id}/invoices/documents/xml/{invoice_id}/authorized`)
  devolve o XML.
- `attributes.danfe` é uma URL `http://internal.mercadolibre.com/...` — interna do ML, não usar.
- Não existem `/users/{id}/invoices/documents/pdf/{invoice_id}` nem `.../pdf/{invoice_id}/authorized`
  (ambos `404`), apesar de aparecerem em resumos da documentação.

**Emitir a nota (30/11/2026):** `POST /users/{user_id}/invoices/orders` com `{ "orders": [ids] }` —
todos os pedidos do carrinho (`GET /packs/{pack_id}`). Quem monta e emite é o Faturador, com os dados
fiscais do SKU e o certificado que já estão no ML. Na conta real, um pedido com envio
`pending`/`buffered` foi recusado com `10502` ("shipment status is not ready_to_ship, shipped or
delivered"); a emissão aceita ainda não foi exercitada, porque cada uma gera NF-e real. No projeto: `POST /api/vendas/:id/nota-fiscal`, só para pedido pago, sem
nota e fora do Full.

**Etiqueta (Mercado Envios):**

- O id do envio vem em `order.shipping.id` (`GET /orders/{id}`); não é guardado localmente.
- `GET /shipments/{id}` com o cabeçalho `x-format-new: true` traz `status`, `substatus` e
  `logistic.type`/`logistic.mode`. Na conta: `me2` com `xd_drop_off`.
- A etiqueta só existe em `status = ready_to_ship`. Em `pending`/`handling` ainda não foi liberada;
  em `shipped`/`delivered` já não está disponível. `logistic.type = self_service` (Flex, fora do
  escopo) e `fulfillment` (Full) não têm etiqueta do vendedor.
- `GET /shipment_labels?shipment_ids={id}&response_type=pdf` devolve o PDF direto. **Baixar a
  etiqueta é o que o ML entende como imprimi-la** — pode mudar o substatus de `ready_to_print` para
  `printed` —, então só é chamado a pedido do usuário, nunca na consulta de disponibilidade. Por
  isso a verificação de 02/10 não baixou nenhuma etiqueta.

**No projeto:** `GET /api/vendas/:id/documentos` (só consulta, diz o que está disponível e por quê),
`GET /api/vendas/:id/nota-fiscal` e `GET /api/vendas/:id/etiqueta` (servem o PDF `inline`, sem
gravar nada). Exigem a conta conectada (`exigirMercadoLivreConectado`). Lógica em
`services/vendas.ts`; chamadas ao ML em `utils/mercadoLivre.ts`.

---

## 15. Dados fiscais do SKU para o Faturador (#61, 02/10/2026)

Na primeira venda de um SKU o Faturador só emite a NF-e se o SKU tiver os dados fiscais cadastrados
no ML; com eles, nota e etiqueta saem sozinhas. Antes isso era preenchido à mão no painel do ML.

**Leitura — verificada na conta real em 02/10/2026:**

- `GET /items/{item_id}/fiscal_information/detail` — o SKU fiscal ligado ao anúncio e os dados dele
  (`{ item_id, seller_id, sku: { sku, title, type, measurement_unit, cost, tax_information } }`).
- `GET /items/fiscal_information/{sku}` — os dados de um SKU.
- `tax_information` em uso na conta: `ncm`, `cest`, `csosn` (`102`), `ean`, `origin_type`
  (`reseller`), `origin_detail` (`0`), `gross_weight`/`net_weight` (kg).
- A conta é do **Simples**: `GET /users/{id}/invoices/tax_rules` volta vazio — não há regra
  tributária; vale o CSOSN. Por isso `origin_type`/`csosn` são constantes em `services/fiscal.ts`
  e não campos do produto.
- O SKU fiscal pode diferir do SKU do anúncio: num item sem `SELLER_SKU` o ML gerou um código
  próprio. O sistema usa o `sku_produto` e liga ao item.
- CEST aparece com e sem pontos (`2805900`, `28.059.00`); o sistema envia só dígitos.
- Não verificado: a resposta para item sem dado fiscal (os três consultados tinham). O código trata
  `404` como "nada cadastrado".
- **`tax_payer_type` (02/10/2026, conta de teste):** `POST /items/fiscal_information` respondeu
  `json_validation_error` com `fields: [{ field: "tax_payer_type", message: "A valid tax_payer_type is
  required in order to create this SKU" }]`. Nenhum valor enviado mudou o erro — nem no corpo nem
  em `tax_information` (`PJ`, `PF`, `company`, `simples_nacional`, `MEI`...). O usuário de teste é
  pessoa física (CPF, sem dados de empresa): o campo é do **cadastro fiscal da conta**, não do envio.
  `erroDadosFiscaisML()` lê `fields` (a mensagem de topo é só "Many errors. N embedded errors") e
  traduz esse caso para "a conta não tem cadastro fiscal de empresa". Na conta real, que é PJ e usa
  o Faturador, a expectativa é que o envio passe — ainda não exercitado lá.

**Escrita — pela documentação; na conta de teste esbarra no `tax_payer_type` (abaixo):**

- `POST /items/fiscal_information` cria; `PUT /items/fiscal_information/{sku}` atualiza.
- `POST /items/fiscal_information/items` com `{ sku, item_id, variation_id? }` liga o SKU ao item.
- Não aceita produto em formato de kit/composto.

**No projeto:** produto tem `origem_produto` (0–8, opcional no cadastro, lido do `<orig>` do ICMS na
importação de NF-e). Anunciar exige NCM (8 dígitos) e origem (`exigirDadosFiscais`), e a tela de
criação pede os dois ali mesmo. Depois de publicar ou editar, `enviarDadosFiscaisDoAnuncio` cria no
ML só o que falta e liga o SKU — não sobrescreve dado que já está lá. A tela de anúncios marca
"Dados fiscais incompletos" e abre um formulário que mostra os valores do ML ao lado e, ao salvar,
atualiza (`PUT`). Falha do ML aqui vira aviso; nunca desfaz anúncio publicado.

---

## 16. Promoções e campanhas — `/seller-promotions` (#51, 09/10/2026)

> **Status: implementado a partir da documentação, ainda não verificado com token.** A sonda contra a
> conta de teste não rodou na sessão de 09/10/2026. O código lê os formatos de forma tolerante (lista
> pura ou `{ results }`, `404` = nenhuma promoção). Ao verificar, corrigir esta seção com o que a API
> devolver de fato.

**Recurso único com `app_version=v2`.** Todos os tipos de promoção passam por `/seller-promotions`;
sem `app_version=v2` a resposta vem no formato antigo, por tipo. Algumas páginas mais novas (Global
Selling) usam `/marketplace/seller-promotions/...` com o cabeçalho `version: v2` — o projeto usa a
forma com query, que é a das páginas do Brasil e da Argentina.

| Para quê | Chamada |
|---|---|
| Campanhas da conta (convites e campanhas próprias) | `GET /seller-promotions/users/{user_id}?app_version=v2` |
| Itens de uma campanha | `GET /seller-promotions/promotions/{id}/items?promotion_type=X&app_version=v2` |
| Promoções de um item (em vigor e convites) | `GET /seller-promotions/items/{item_id}?app_version=v2` |
| Desconto próprio / aderir | `POST /seller-promotions/items/{item_id}?app_version=v2` |
| Remover desconto / sair | `DELETE /seller-promotions/items/{item_id}?promotion_type=X[&promotion_id=Y]&app_version=v2` |

**Status de um item numa promoção:** `candidate` (convidado; `price` vem 0 e o que vale é
`min_discounted_price`/`max_discounted_price`/`suggested_discounted_price`), `pending` (programado),
`started` (em vigor), `finished`. O sistema guarda os três primeiros como `candidato`/`programado`/`ativo`.

**Desconto próprio (`PRICE_DISCOUNT`):**
- Corpo: `{ promotion_type: "PRICE_DISCOUNT", deal_price, start_date, finish_date }` (e `top_deal_price`
  opcional, para compradores de nível alto do Mercado Pontos — não usado). Preço, não percentual.
- Desconto entre **5% e 80%**; duração máxima de **14 dias** (páginas do Brasil). O ML compara só a
  data, não a hora — o sistema manda `T00:00:00` no início e `T23:59:59` no fim.
- **Aumentar o preço do item derruba o desconto.** Se o item estiver numa `DEAL` quando o desconto
  começar, o desconto só vale depois que a `DEAL` acabar.
- O ML pode aplicar um desconto extra por conta própria sobre o desconto do vendedor ("boost"), com
  campos `boosted_offer`/`discount_meli_boosted_percentage` na resposta — não tratado.

**Aderir a campanha:** o corpo leva `promotion_id` e `promotion_type`, mais:
- `deal_price` nas campanhas em que o vendedor escolhe o preço (`DEAL`, `SELLER_CAMPAIGN`,
  `MARKETPLACE_CAMPAIGN`...), dentro da faixa `min`/`max` do convite;
- `offer_id` nas de oferta pronta (`SMART`, `PRICE_MATCHING`...), sem preço — o ML já definiu;
- `deal_price` **e** `stock` em `LIGHTNING` (oferta relâmpago) — implementado em 15/10/2026, ver abaixo.

**Oferta relâmpago (`LIGHTNING`):**
- Na adesão vão `promotion_id`, `promotion_type: "LIGHTNING"`, `deal_price` e `stock`, que é a
  quantidade de unidades que o vendedor **reserva** para a oferta. Quando a reserva esgota, a oferta
  acaba sozinha no item.
- A faixa aceita de `stock` vem em `GET /seller-promotions/promotions/{id}/items?promotion_type=LIGHTNING`,
  no campo `stock` de cada item (`{ min, max }`), junto da faixa de preço
  (`min_discounted_price`/`max_discounted_price`). O recurso do item (`/seller-promotions/items/{id}`)
  não garante esse campo, por isso `aderirCampanha()` relê o item na listagem da campanha na hora de
  aderir (`buscarItemNaCampanhaMercadoLivre`, que percorre as páginas de 50). Depois da adesão,
  `stock` pode vir como número, que é a quantidade reservada; `lerEstoquePromocao()` aceita os dois formatos.
- Além da faixa do ML, o sistema limita a reserva à quantidade anunciada do item
  (`anuncio_item.quantidade_anuncio_item`), porque não dá para reservar o que não está à venda.
- Editar uma oferta relâmpago, segundo a documentação, exige sair e aderir de novo. O sistema não
  oferece edição: o caminho é "Sair" e "Aderir".
- O desconto máximo de `LIGHTNING` e das outras promoções configuráveis pelo vendedor passou de 70%
  para 80% (página da Argentina).
- **Ainda não verificado com token.** A conta de teste não recebe convites; os formatos acima vêm da
  documentação (`ofertas-relampago`, `lightning-deal`). Conferir na conta da Modamym no primeiro
  convite real e corrigir esta seção se divergir.

**Notificações:** tópicos `public_offers` (oferta criada ou mudou de status) e `public_candidates`
(item convidado). O `resource` aponta para a oferta/convite (`/seller-promotions/offers/{id}` ou
`/seller-promotions/promotions/offer/{id}/{user_id}`), não para o item. Os dois tópicos precisam
estar marcados no app do ML — a tela de Configurações acusa se faltarem.

**No projeto:**
- `promocao_anuncio` guarda o retrato das promoções de cada MLB (chave: MLB + tipo + campanha;
  desconto próprio com campanha vazia). Regravado inteiro por `sincronizarPromocoesItem()` em
  `services/promocoes.ts` — apaga e insere, para promoção que sumiu no ML sumir aqui também.
- Quem atualiza: varredura da conta depois do OAuth e ao abrir a tela de campanhas (no máximo a cada
  15 min, em segundo plano); notificações `public_offers`/`public_candidates`; e toda notificação
  `items`/`items_prices`, porque início, fim e queda de promoção mexem no preço.
- A listagem de anúncios usa o menor preço promocional ativo do MLB (`preco_vigente_*`) para mostrar o
  selo e calcular margem e tarifa. O financeiro **não** lê esta tabela: `venda_item` já tem o valor pago.
- Preço promocional abaixo do custo do produto responde `409` com `details.codigo = MARGEM_NEGATIVA`;
  a tela pergunta e reenvia com `confirmar_margem_negativa: true`.
- Campanhas são lidas ao vivo (`GET /api/promocoes`); só a primeira página (50) de itens de cada uma.

---

## 17. Busca de categoria por nome (21/10/2026)

A busca de categoria do ML para vincular uma categoria local (`tela de criar/editar categoria`) é
**local**: a árvore inteira do site MLB vem de um download só (`/sites/MLB/categories/all`, JSON
comprimido em gzip, ~1,5 MB) e fica em cache em memória por 24 h no backend
(`utils/arvoreCategoriasML.ts`). Termo digitado é casado contra nomes e caminhos na memória —
**sem chamada por tecla** ao ML. O endpoint `/sites/MLB/domain_discovery/search` foi abandonado de
propósito: com termos curtos ("roupa", "perfume") ele acerta domínios de nicho, não a categoria
principal.

- **Nomes de categoria se repetem entre ramos.** Medido em 21/10/2026: 10.634 categorias finais
  (folhas) e **1.397 nomes repetidos**. "Perfumes" existe em `Beleza e Cuidado Pessoal`
  (670 mil anúncios), `Pet Shop › Cães › Higiene e Limpeza › Artigos para os Pêlos` (13 mil) e
  `Mais Categorias › Esoterismo e Ocultismo` (5 mil) — só o caminho distingue uma da outra, por
  isso o frontend sempre exibe o `caminho`, no dropdown, no cartão de escolhida e na listagem.
- `total_items_in_this_category` vem em cada nó da árvore (sem chamada extra) e **define a ordem**
  do maior para o menor: "Shampoos e Condicionadores" de Beleza (324 mil anúncios) vem antes do
  "Shampoos" de `Pet Shop › Roedores` (205). A pontuação de casamento (nome igual, início de
  palavra, caminho, parcial) só desempata os totais. Essa ordem é intencional e inversa ao óbvio:
  com pontuação na frente, o casamento exato de nicho errado sempre ganhava — o "Shampoos" do Pet
  Roedores casa com o nome inteiro (p=0) e o da Beleza casa em parte (p=1), e nenhum desempate
  resolve isso; medida na árvore em 21/10/2026.
- O caminho vem do campo `path_from_root` do nó, unido por `" > "` (a categoria é o último item).
  O campo `domain_name` da resposta da busca mantém esse mesmo valor por compatibilidade: no ML,
  "domínio" não é caminho.
- A listagem e o `?id=` leem o caminho da cache em memória (`caminhoCategoriaML()`); se a árvore
  ainda não carregou (primeiros segundos do servidor), o valor vem `null` e a tela mostra só o
  código, sem erro. No `?id=` o fallback é o `path_from_root` da própria resposta de
  `/categories/{id}`.

---

## 18. Recursos descontinuados e substitutos adotados (29/11/2026)

| Antes | Agora | Aviso do ML |
|---|---|---|
| `GET /items?ids=` (`code`) | `GET /items/bulk?ids=` (`status_code`, campos com prefixo `body.`) | Migrar até 25/10/2026; o antigo responde 403 `ResourceDeprecated` em parte das chamadas |
| `price` do `GET /items` | `GET /items/{id}/prices`, entrada `standard` (o preço que o vendedor definiu; `/sale_price` já traz a promoção) | Campo será retirado, sem data; criar e editar preço continua no `/items` |
| `condition: "new"` na criação | atributo `ITEM_CONDITION` com `value_id` `2230284` | `condition` mantido só por compatibilidade |
| `GET /shipments/{id}/costs` sem cabeçalho | com `x-format-new: true` | Obrigatório desde 12/10/2025 |
| App com escopos `urn:mp:` | App só do Mercado Livre | Desde 30/08/2026 o app que não separar perde o acesso às APIs |

Sem os escopos do Mercado Pago, a notificação `payments` é ignorada e o reembolso chega pelo
`orders_v2`: nos 33 pedidos com estorno da conta, 32 vieram `cancelled` e 1 (contestação no cartão)
continuou `paid`.

## Fontes

- <https://developers.mercadolivre.com.br/pt_br/produto-sincronizacao-de-publicacoes>
- <https://developers.mercadolivre.com.br/pt_br/automatizacoes-de-precos>
- <https://developers.mercadolivre.com.br/en_us/services-sync-listings>
- <https://global-selling.mercadolibre.com/devsite/sync-and-modify-listings-gs>
- <https://developers.mercadolibre.com.ar/en_us/catalog-listing>
- <https://developers.mercadolivre.com.br/pt_br/produto-receba-notificacoes>
- <https://developers.mercadolivre.com.br/pt_br/recebendo-notificacoes>
- <https://www.mercadopago.com.br/developers/pt/reference/payments/_payments_id/get>
- <https://developers.mercadolivre.com.br/en_us/products-receive-notifications>
- <https://global-selling.mercadolibre.com/devsite/receive-notifications>
- <https://developers.mercadolivre.com.br/pt_br/gerenciar-moderacoes>
- <https://developers.mercadolivre.com.br/pt_br/com-pausa>
- <https://developers.mercadolivre.com.br/pt_br/concorrencia-em-catalogo>
- <https://developers.mercadolivre.com.br/pt_br/atualiza-tuas-publicacoes>
- <https://developers.mercadolivre.com.br/pt_br/publique-seus-anuncios-novamente>
- <https://developers.mercadolivre.com.br/pt_br/gerenciar-tabela-de-medida>
- <https://developers.mercadolivre.com.br/pt_br/validacao-tabela-de-medidas>
- <https://developers.mercadolivre.com.br/pt_br/atributos>
- <https://developers.mercadolivre.com.br/pt_br/desconto-individua>
- <https://developers.mercadolivre.com.br/devcenter/gerenciar-ofertas>
- <https://developers.mercadolibre.com.ar/en_us/manage-promotion>
- <https://developers.mercadolibre.com.ar/en_us/seller-campaigns>
- <https://global-selling.mercadolibre.com/devsite/price-discount>
- <https://global-selling.mercadolibre.com/devsite/deals-gs>
- <https://developers.mercadolivre.com.br/pt_br/ofertas-relampago>
- <https://developers.mercadolibre.com.ar/en_us/lightning-deal>
- <https://global-selling.mercadolibre.com/devsite/en_us/seller-campaign/lightning-deal-gs>
- <https://developers.mercadolivre.com.br/pt_br/itens-e-buscas>
- <https://developers.mercadolivre.com.br/pt_br/api-de-precos>
- <https://developers.mercadolivre.com.br/pt_br/gerenciamento-de-envios>
- <https://developers.mercadolivre.com.br/pt_br/publicacao-de-produtos>
- <https://developers.mercadolivre.com.br/pt_br/gerencie-seu-aplicativo>

---

## Frete do vendedor na estimativa de lucro (30/11/2026)

Verificado na conta real com GETs: `GET /users/{user_id}/shipping_options/free` com `dimensions`
(`AxLxC,peso`, cm e g inteiros), `item_price`, `listing_type_id`, `mode=me2`, `condition=new` e
`logistic_type` (o padrão em `GET /users/{id}/shipping_preferences`). O custo é
`coverage.all_country.list_cost` e bate com `senders[].cost` das vendas. Não muda com o tipo de
anúncio. Abaixo de R$ 79 o vendedor também paga, e mandar `free_shipping=true` ali infla a cotação;
por isso não é enviado. `listing_prices` devolve `fixed_fee` 0 também abaixo de R$ 79 (Moda), então
tarifa e frete somam sem dobrar. No projeto: `GET /api/anuncios/frete`.

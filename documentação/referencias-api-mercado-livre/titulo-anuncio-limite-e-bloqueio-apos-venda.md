# Mercado Livre API — Título do anúncio: limite de caracteres e bloqueio de edição após venda

> Nota sobre a origem deste documento: as páginas oficiais de developers.mercadolivre.com.br e
> global-selling.mercadolibre.com estão atrás de proteção anti-bot (Cloudflare) e bloquearam o
> download automático (HTTP 403) nesta pesquisa (05/08/2026). Este arquivo é, portanto, um resumo
> compilado a partir de buscas na web (documentação oficial referenciada por terceiros, fóruns
> oficiais de desenvolvedores do ML e integradores) — não um dump literal da doc. Sempre que uma
> mudança de comportamento da API for suspeita, valide diretamente em
> `GET https://api.mercadolibre.com/items/{ID}` com um token válido antes de confiar neste resumo.

## 1. Limite de caracteres do título (`title`)

- O campo `title` de um item (`POST /items`, `PUT /items/{id}`) tem limite prático de **60
  caracteres** no marketplace brasileiro (MLB). Esse valor é o mesmo adotado por integradores
  (Tray, VTEX, Ideris, Anymarket etc.) e é consistente com o padrão observado em atributos
  correlatos da API (ex.: `value_max_length: 60` no atributo `BRAND`).
- Esse é um limite da API/regra de negócio do ML, **não** um limite do nosso banco — a coluna
  `titulo_anuncio` em `anuncio` é `varchar(255)` (ver `banco de dados/kanzas-bd.sql:227`), então
  não há truncamento no nosso lado antes de chegar no ML.
- Implementado no projeto: `maxLength={60}` em `frontend/src/pages/Ads/AdsEdit.tsx` (contador
  `{titulo.length}/60 caracteres` ao lado do campo).

## 2. Bloqueio de edição do título após a primeira venda

- Regra observada e amplamente documentada por integradores desde a mudança de política do ML
  (referenciada como vigente "a partir de 9 de março"): **uma vez que o item registra pelo menos
  uma venda (`sold_quantity > 0`), o Mercado Livre passa a rejeitar alteração de `title` via API**
  (também bloqueia `condition` e `buying_mode`). A exceção documentada é para contas de "Lojas
  oficiais" do ML, fora do escopo deste projeto.
- O campo `sold_quantity` é retornado pelo recurso de item padrão (`GET /items/{id}`) e também no
  endpoint de multiget (`GET /items/bulk?ids=...&attributes=...,body.sold_quantity,...`) usado neste projeto
  em `buscarAnunciosEmLoteMercadoLivre` (`backend/src/utils/mercadoLivre.ts`).
- Para itens com variações, `sold_quantity` existe tanto no nível raiz do item quanto em cada
  objeto de `variations[]` — é preciso checar os dois níveis.
- Para anúncios de família (vários MLBs agrupados por `family_id`, ver `isAnuncioFamilia` em
  `backend/src/services/anuncios.ts`), cada MLB membro é um item independente no ML e deve ser
  checado individualmente.

## 3. O que mudou com o modelo User Products (28/08/2026)

A regra da seção 2 continua valendo para `title` — mas `title` deixou de ser um campo do vendedor
nesta conta. No modelo User Products quem se edita é o **`family_name`**, e o `title` é derivado
dele mais os atributos de variação do item.

**Correção de 02/10/2026:** a documentação oficial de User Products restringe a alteração do
`family_name` a itens **sem venda**, e na conta de teste o `PUT /items` com `family_name` foi
recusado mesmo sem venda — ver "Renomear depois de publicado" na seção 10 de
`regras-e-uso-da-api.md` para os dois caminhos que o código tenta e a mensagem quando ambos
recusam. O texto abaixo descreve a premissa original (editável mesmo com venda), que não se
confirmou.

Premissa original: alterar o `family_name` de um item faz o ML **recalcular o `title`** e replicar a
mudança para todos os itens do mesmo User Product, de forma assíncrona.

Duas consequências para o código:

- **O nome da família passou a ser editável de verdade.** Antes, num anúncio-pai de família o
  título só era gravado localmente (não havia um MLB único onde aplicá-lo). Agora basta um `PUT`
  de `family_name` em **um** membro qualquer: o ML replica para os irmãos. Mandar em todos
  duplicaria o trabalho e arriscaria recálculos concorrentes do `family_id`.
- **O `family_id` pode ser recalculado.** A doc lista isso como um dos efeitos possíveis de mudar o
  `family_name`. Como o anúncio-pai local é identificado por `FAM-{family_id}`, um id novo deixaria
  o registro apontando para uma família inexistente e a próxima sincronização criaria um segundo
  anúncio para os mesmos MLBs. `reconciliarFamilyId()` relê um membro após a edição e realinha o
  `codigo_anuncio` quando o id muda.

Limite de tamanho: o `family_name` deve caber no `max_title_length` do domínio. Verificado em
`GET /categories/MLB188065` (Calças) em 28/08/2026: **60** — o mesmo limite que a tela já aplicava.

`GET /user-products/{user_product_id}` existe e devolve o User Product com `name` (o título
composto), `family_name`, `domain_id` e os atributos. `GET /families/{id}` e `GET /domains/{id}`
**não** existem (404).

### Estado no projeto

- `backend/src/services/anuncios.ts`: `editarAnuncio` envia `family_name` (não `title`), tanto para
  produto único quanto para família; o título gravado localmente é o `title` que o ML devolve na
  resposta do `PUT`, não o nome digitado. O bloqueio por venda saiu de `editarAnuncio`.
- `anuncioPossuiVenda()` continua existindo e sendo exposto como `possui_venda_anuncio`: a venda
  ainda congela `condition` e `buying_mode`, e é informação que muda o que dá para mexer.
- `frontend/src/pages/Ads/AdsEdit.tsx`: o campo passou a se chamar **Nome**, sempre editável, com a
  explicação de que o ML acrescenta cor e tamanho para formar o título.

**Verificação pendente:** não existe dry-run para `PUT /items/{id}`, então a aceitação do
`family_name` na edição está apoiada na documentação oficial, não em um teste na conta. O primeiro
rename de um anúncio real confirma — e é onde se vê também se o `family_id` foi recalculado.

## 4. Implementação anterior (05/08/2026, substituída pela seção 3)

- `backend/src/utils/mercadoLivre.ts`: `sold_quantity` adicionado ao `attributes` do multiget e ao
  tipo `AnuncioML` (raiz e por variação).
- `backend/src/services/anuncios.ts`: `anuncioPossuiVenda(detalhe)` bloqueava (HTTP 400) qualquer
  tentativa de alterar `titulo_anuncio` quando havia venda.
- `frontend/src/pages/Ads/AdsEdit.tsx`: campo de título ficava `readOnly` quando
  `possui_venda_anuncio === true`.

## Fontes consultadas

- https://universidademarketplaces.com.br/blog/mudou-de-novo-nao-e-mais-possivel-alterar-titulos-no-mercado-livre-a-partir-de-uma-venda/
- https://academiadoecommerce.com/artigo/o-fim-da-edicao-de-anuncios-no-mercado-livre-o-que-fazer
- https://www.conectaads.com.br/editar-um-anuncio-no-mercado-livre/
- https://developers.mercadolivre.com.br/pt_br/user-products (via WebSearch — Cloudflare bloqueia o download)
- https://developers.mercadolivre.com.br/pt_br/preco-variacao (idem)
- https://atendimento.ideris.com.br/hc/pt-br/articles/21406180401431-Como-alterar-o-t%C3%ADtulo-de-an%C3%BAncio-Mercado-Livre-na-Ideris
- https://developers.mercadolivre.com.br/pt_br/servico-sincronizacao-de-publicacoes (página oficial —
  não foi possível baixar o conteúdo diretamente, bloqueado por Cloudflare/403)
- https://global-selling.mercadolibre.com/devsite/sync-and-modify-listings-gs (página oficial —
  idem, bloqueado por Cloudflare/403)

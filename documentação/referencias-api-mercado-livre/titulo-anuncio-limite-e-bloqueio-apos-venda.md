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
  endpoint de multiget (`GET /items?ids=...&attributes=...,sold_quantity,...`) usado neste projeto
  em `buscarAnunciosEmLoteMercadoLivre` (`backend/src/utils/mercadoLivre.ts`).
- Para itens com variações, `sold_quantity` existe tanto no nível raiz do item quanto em cada
  objeto de `variations[]` — é preciso checar os dois níveis.
- Para anúncios de família (vários MLBs agrupados por `family_id`, ver `isAnuncioFamilia` em
  `backend/src/services/anuncios.ts`), cada MLB membro é um item independente no ML e deve ser
  checado individualmente.

## 3. Implementação no projeto (05/08/2026)

- `backend/src/utils/mercadoLivre.ts`: `sold_quantity` adicionado ao `attributes` do multiget e ao
  tipo `AnuncioML` (raiz e por variação).
- `backend/src/services/anuncios.ts`: nova função `anuncioPossuiVenda(detalhe)` — consulta o ML e
  retorna `true` se o anúncio (ou algum MLB membro/variação) já teve venda. Usada em dois pontos:
  - `editarAnuncio`: rejeita (HTTP 400) qualquer tentativa de alterar `titulo_anuncio` quando
    `anuncioPossuiVenda` é verdadeiro, antes de chamar o ML.
  - `detalharAnuncio` (controller, rota `GET /api/anuncios/:id/detalhe`): expõe
    `possui_venda_anuncio: boolean` na resposta, consumido pelo frontend.
- `frontend/src/pages/Ads/AdsEdit.tsx`: campo de título fica `readOnly` (com aviso explicativo)
  quando `anuncio.possui_venda_anuncio === true`; editável (até 60 caracteres) caso contrário.

## Fontes consultadas

- https://universidademarketplaces.com.br/blog/mudou-de-novo-nao-e-mais-possivel-alterar-titulos-no-mercado-livre-a-partir-de-uma-venda/
- https://academiadoecommerce.com/artigo/o-fim-da-edicao-de-anuncios-no-mercado-livre-o-que-fazer
- https://www.conectaads.com.br/editar-um-anuncio-no-mercado-livre/
- https://atendimento.ideris.com.br/hc/pt-br/articles/21406180401431-Como-alterar-o-t%C3%ADtulo-de-an%C3%BAncio-Mercado-Livre-na-Ideris
- https://developers.mercadolivre.com.br/pt_br/servico-sincronizacao-de-publicacoes (página oficial —
  não foi possível baixar o conteúdo diretamente, bloqueado por Cloudflare/403)
- https://global-selling.mercadolibre.com/devsite/sync-and-modify-listings-gs (página oficial —
  idem, bloqueado por Cloudflare/403)

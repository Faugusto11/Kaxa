# Tabela de medidas (guia de tamanhos) — como isso funciona

Guia de leitura, escrito em 09/09/2026 junto com a implementação (issue #48). Aqui está o **modelo
mental**: o que é, onde o dado mora e como o sistema usa. As regras cruas da API — endpoints,
payloads, códigos de erro, pegadinhas — estão na **seção 13 de `regras-e-uso-da-api.md`**, que é a
referência canônica; este arquivo não as repete.

## O problema que isso resolve

Anunciar qualquer roupa falhava na validação do Mercado Livre com `Attribute [SIZE_GRID_ID] is
missing`, com o formulário inteiro preenchido. A tabela de medidas é obrigatória em categoria de
moda e não é um campo digitável: é um objeto que vive na conta do vendedor no ML, e o anúncio
precisa apontar para ela.

O motivo de o sistema nunca ter mandado esse dado: `SIZE_GRID_ID` vem de
`GET /categories/{id}/attributes` com a **lista de tags vazia** (e `SIZE_GRID_ROW_ID` vem `hidden`),
e a importação de atributos da categoria só traz o que é `required` ou `allow_variations`. Não era
descuido do filtro — é que o ML não marca esse atributo como obrigatório em lugar nenhum da ficha
da categoria.

## Onde o dado mora

- **A tabela em si fica no Mercado Livre**, presa ao vendedor (`seller_id`) e a um **domínio de
  catálogo** (`PANTS`, `SHIRTS`, ...) — não a uma categoria. Uma tabela de calça vale para toda
  categoria cujo `settings.catalog_domain` seja `MLB-PANTS`. O sistema não guarda cópia de medida
  nenhuma: lê da API toda vez.
- **No banco local ficam só os códigos usados**, em `anuncio_item`: `codigo_grade_ml` (a tabela,
  ex. `3622900`) e `codigo_linha_grade_ml` (a linha do tamanho daquela variação, ex. `3622900:6`).
- Consequência boa: tabela criada ou apagada pelo site do ML aparece no sistema na hora seguinte,
  sem sincronização nenhuma. Consequência ruim: sem internet/token, não há tabela para escolher.

## O modelo do Mercado Livre, em quatro fatos

1. **A tabela é do domínio, não da categoria.** Não existe "escolher em quais categorias ela vale".
2. **Uma tabela atende um gênero só.** O gênero é atributo da própria tabela, e o ML recusa item
   cujo gênero não bate com o dela. "Aplicar a tabela feminina no masculino" não existe: cria-se
   outra com as mesmas linhas (é o botão "copiar tamanhos" da tela).
3. **Cada linha é um tamanho** (`"<id da tabela>:<n>"`), com o tamanho da etiqueta e as medidas.
   O anúncio aponta para a tabela; cada variação aponta para a sua linha.
4. **Dá para criar e excluir; não dá para corrigir.** Linha publicada não se edita — só se
   acrescenta linha nova. Excluir não funciona em tabela que algum anúncio esteja usando.

## Como o sistema usa (arquivos)

| Onde | O quê |
|---|---|
| `backend/src/services/anuncios.ts` | Todo o bloco "TABELA DE MEDIDAS": detectar se a categoria exige, listar as tabelas da conta, montar o modelo do formulário, criar, excluir e resolver a linha de cada item na publicação |
| `backend/src/utils/mercadoLivre.ts` | As chamadas HTTP ao ML (busca, ficha do domínio, criar, excluir) |
| `backend/src/routes/anuncios.ts` | `GET /api/anuncios/grades` (situação para o anúncio), `GET|POST /api/anuncios/tabelas-medidas`, `DELETE /api/anuncios/tabelas-medidas/:id` |
| `frontend/src/components/AdsCreate/Configurar.tsx` | Cartão "Tabela de Medidas" no passo de configuração do anúncio |
| `frontend/src/pages/Ads/SizeCharts.tsx` | Tela `/anuncios/tabelas-medidas`: lista, copia, cria e exclui |

O caminho feliz: a tela de criação de anúncio pergunta ao backend se a categoria exige grade; se
exigir, mostra as tabelas da conta, escolhe sozinha quando só há uma e casa a linha de cada
variação pelo atributo `SIZE` do produto. Na publicação o backend refaz a checagem e injeta
`SIZE_GRID_ID`/`SIZE_GRID_ROW_ID` no payload.

## Como testar sem publicar nada

O sistema tem **modo homologação** (`configuracao_sistema`, ligado no servidor): criar anúncio só
roda `POST /items/validate` e não publica. É assim que todo o fluxo foi verificado — inclusive o
ciclo criar tabela → validar anúncio com ela → excluir tabela. Criar tabela, porém, é escrita real
na conta em qualquer modo: não existe dry-run para `POST /catalog/charts`.

## Para estudar depois

- Seção 13 de `regras-e-uso-da-api.md` — endpoints, payloads e os erros que o ML devolve.
- Issue #48 no GitHub — o diagnóstico original, os testes e o que ficou de fora.
- Doc oficial (o site bloqueia `WebFetch`; `WebSearch` indexa):
  <https://developers.mercadolivre.com.br/pt_br/gerenciar-tabela-de-medida>,
  <https://developers.mercadolivre.com.br/en_us/size-guide>,
  <https://global-selling.mercadolibre.com/devsite/create-an-item-with-size-chart>.
  Atenção: a doc está incompleta (não menciona `DELETE`/`PUT`, e traz `main_attribute` como array,
  que o ML recusa). Confie mais na seção 13, que foi verificada contra a conta.
- **Editar tabela**: testado em 16/09/2026 e existe, ao contrário do que a doc oficial sugere.
  Renomear, corrigir medida de uma linha e acrescentar tamanho: dá. Mudar o tamanho de uma linha,
  apagar linha e trocar o gênero da tabela: não dá. Detalhes e erros exatos na seção 13. Ainda **não
  está implementado no sistema** — a tela só cria e exclui.

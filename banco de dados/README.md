# Modamym: Banco de Dados

Este diretório contém a modelagem e o script SQL do banco de dados do sistema Modamym.

## Arquivos

- `Modelagem.brM3`: DER editável no brModelo.
- `kanzas-bd.sql`: script SQL de criação do banco.

## Ideia central do DER

O banco separa três coisas que parecem parecidas, mas têm papéis diferentes:

```text
produto = item individual do estoque interno
familia = agrupamento de produtos internos parecidos
anuncio = publicação importada ou criada no Mercado Livre
```

Exemplo:

```text
Familia: Nike Air Force
Produto: Nike Air Force azul 40
Produto: Nike Air Force azul 42
Produto: Nike Air Force branco 40
```

Cada produto é uma variação real com estoque, custo, SKU e dados fiscais próprios. A família serve para agrupar essas variações no cadastro interno.

O anúncio é separado desse cadastro interno porque ele pode vir pronto da API do Mercado Livre. Nesse caso, ele não precisa ter produto, família ou entrada de estoque cadastrados no sistema.

## Produto e família

A relação principal é:

```text
familia -> produto
```

Uma família pode ter vários produtos. Um produto pode ficar temporariamente sem família enquanto ainda está sendo organizado.

Na prática:

```text
produto existe no estoque
familia agrupa produtos
anuncio pode existir sem produto e sem familia
```

## Categoria, atributos e valores

A categoria pertence ao produto.

Isso acontece porque a categoria define quais atributos aquele produto precisa ter.

Exemplo:

```text
Categoria: Tenis
Atributos: Cor, Tamanho, Material

Produto: Nike Air Force azul 40
Cor: Azul
Tamanho: 40
Material: Couro sintetico
```

A relação funciona assim:

```text
categoria -> categoria_atributo -> atributo
```

`categoria_atributo` indica como cada atributo funciona dentro de uma categoria.

Campos importantes:

- `obrigatorio_categoria_atributo`: indica se o produto precisa preencher esse atributo.
- `variante_categoria_atributo`: indica se o atributo diferencia variações, como cor ou tamanho.
- `ordem_categoria_atributo`: define a ordem em que os atributos aparecem na tela.

## Opções, unidades e valores livres

O modelo permite atributos com valores cadastrados e também valores livres.

Exemplos de valores cadastrados:

```text
Cor: Azul, Preto, Branco
Tamanho: 38, 39, 40, 41
```

Exemplos de valores livres:

```text
Material: Couro sintetico
Volume: 75 ml
```

Por isso existem:

```text
atributo
atributo_opcao
unidade
produto_atributo_opcao
```

O raciocínio é:

```text
atributo = o tipo de informação, como Cor ou Volume
atributo_opcao = uma opção cadastrada, como Azul ou 40
unidade = unidade de medida, como ml, L, kg
produto_atributo_opcao = valor escolhido ou preenchido para um produto
```

Assim o sistema consegue representar tanto:

```text
Cor = Azul
```

quanto:

```text
Volume = 75 ml
Material = Couro sintetico
```

## Imagens

As imagens pertencem ao item do anúncio.

```text
anuncio_item -> imagem
```

Essa decisão separa o cadastro interno do produto do conteúdo publicado no Mercado Livre. O produto guarda dados de estoque e identificação; a imagem fica no contexto da variação anunciada.

Como a imagem está ligada ao `anuncio_item`, cada variação publicada pode ter suas próprias imagens dentro do anúncio, mesmo que ela não exista como produto interno.

## Anúncios

O anúncio representa a publicação no Mercado Livre.

```text
anuncio
```

Ele pode ser importado diretamente da API e existir sozinho no sistema.

Por isso, a ligação com `familia` é opcional:

```text
familia -> anuncio
```

Quando o anúncio foi criado a partir do cadastro interno, ele pode apontar para uma família. Quando ele foi apenas importado do Mercado Livre e não será conciliado com estoque local, ele fica sem família.

## Itens de anúncio

O `anuncio_item` representa cada variação publicada dentro de um anúncio.

```text
anuncio -> anuncio_item
```

Exemplo:

```text
Anuncio: Nike Air Force
Anuncio item: Nike Air Force azul 40
Anuncio item: Nike Air Force azul 42
```

É no `anuncio_item` que ficam informações específicas da variação anunciada, como:

```text
codigo_anuncio_item
nome_anuncio_item
valor_venda_anuncio_item
quantidade_anuncio_item
status_anuncio_item
atributos_anuncio_item
imagem
```

Esse formato evita confusão: o anúncio é o conjunto publicado, e o item do anúncio é a variação publicada dentro desse conjunto.

A ligação com `produto` é opcional:

```text
anuncio_item -> produto
```

Ela só é preenchida quando aquele item anunciado também existe no estoque interno. Para anúncios importados do Mercado Livre que não terão produto cadastrado, o `anuncio_item` guarda os próprios dados importados, como preço, quantidade, nome e atributos da variação.

## Vendas

A venda representa o pedido recebido do Mercado Livre.

```text
venda -> venda_item
```

A venda guarda informações gerais:

```text
cod_venda
estado_venda
cidade_venda
data_venda
valor_total_venda
```

O `venda_item` indica quais itens foram vendidos naquela venda.

```text
venda_item -> anuncio_item
```

Com isso, é possível sair de uma venda e descobrir:

```text
venda -> venda_item -> anuncio_item -> anuncio
```

Esse caminho permite analisar quais anúncios e quais itens de anúncio venderam mais.

Quando o item vendido também estiver ligado a um produto interno, o caminho pode continuar:

```text
venda -> venda_item -> anuncio_item -> produto -> familia
```

Quando o item vendido veio apenas do Mercado Livre, a análise continua funcionando pelo próprio `anuncio_item`, sem depender de produto ou família.

Nesses casos, o custo pode ficar vazio porque não existe entrada de estoque interna para aquele item. A venda ainda pode ser analisada por anúncio, item anunciado, preço, quantidade, cidade, estado e data.

## Entrada de estoque

A entrada de estoque registra como os produtos entraram no sistema.

Ela pode acontecer de duas formas:

```text
por NF-e
por cadastro manual
```

Por isso existem:

```text
entrada_estoque
entrada_estoque_item
```

`entrada_estoque` representa o evento de entrada.

Exemplo:

```text
origem_entrada_estoque: NFE
chave_nfe_entrada_estoque: 3526...
fornecedor_entrada_estoque: Fornecedor X
data_entrada_estoque: 2026-04-20
```

`entrada_estoque_item` representa os produtos que entraram naquela entrada.

Exemplo:

```text
produto: Nike Air Force azul 40
quantidade_entrada_estoque_item: 5
custo_unitario_entrada_item: 200.00
```

A relação é:

```text
entrada_estoque -> entrada_estoque_item -> produto
```

Isso é necessário porque uma entrada pode conter vários produtos, e o mesmo produto pode entrar no estoque várias vezes em datas, custos e origens diferentes.

## Fluxo geral

O DER pode ser entendido por estes caminhos:

```text
familia -> produto
categoria -> atributo -> atributo_opcao
produto -> produto_atributo_opcao
anuncio -> anuncio_item
anuncio_item -> produto
familia -> anuncio
anuncio_item -> imagem
venda -> venda_item -> anuncio_item
entrada_estoque -> entrada_estoque_item -> produto
```

Em resumo:

```text
produto é o centro do estoque
familia agrupa produtos internos
categoria define atributos permitidos
anuncio representa a publicação no Mercado Livre
anuncio_item representa a variação anunciada
imagem pertence ao item anunciado
venda registra o pedido
venda_item registra o item anunciado que foi vendido
entrada_estoque registra a origem da entrada
entrada_estoque_item registra o produto que entrou
```

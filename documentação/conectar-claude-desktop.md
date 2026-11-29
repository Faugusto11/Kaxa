# Conectar o Kaxa ao Claude Desktop

Com esta conexão, o Claude (app de computador) consulta e, se o token permitir, altera produtos,
anúncios e vendas do Kaxa direto na conversa. Exemplo: *"qual produto deu mais lucro em novembro?"*.

- Funciona em qualquer lugar com internet, mas só no computador onde foi configurado (não no
  celular nem no claude.ai).
- **O token decide o que o Claude pode fazer.** A extensão apresenta o token ao Kaxa e recebe de volta
  só as ferramentas permitidas: com um token de leitura, nenhum comando que altera dados aparece.

## 1. Pré-requisito

**Claude Desktop** instalado: <https://claude.ai/download>.

## 2. Gerar o token no Kaxa

1. Entre no Kaxa e abra **Configurações**.
2. Em **Acesso externo ao sistema → Tokens de integração**, clique em **Novo token**.
3. Preencha:
   - **Nome:** por exemplo, `Claude Desktop`.
   - **Validade:** 30 dias, 90 dias ou 1 ano.
   - **Acesso:** marque **Leitura** só nas áreas que o Claude pode ver, e **Leitura e escrita** só nas
     que ele pode alterar. Deixe em **Sem acesso** o que ele não deve ver (por exemplo, **Custos**, se
     não quiser expor custo e lucro). Na dúvida, use **Leitura**.
4. Clique em **Gerar token** e **copie o token**. Ele aparece só uma vez.

> Para ver resumo e lucro do Financeiro, o token precisa de **Faturamento e lucro** e de **Custos**.

## 3. Instalar a extensão Kaxa

1. No Kaxa, em **Configurações → Conexões → Tokens de integração**, clique em **Baixar extensão** (arquivo
   `kaxa.mcpb`). O arquivo já leva o endereço do site de onde foi baixado.
2. No Claude Desktop, abra **Configurações → Extensões → Configurações avançadas → Instalar extensão…** e
   escolha o arquivo. Dois cliques nele, ou arrastá-lo para **Extensões**, também funcionam.
3. Clique em **Instalar**. O campo **Endereço do Kaxa** já vem preenchido com o site; no campo **Token de
   integração**, cole o token gerado nesse mesmo site.
4. Confira que a extensão **Kaxa (endereço do site)** está ativada em **Settings → Extensions**. Quem usa mais
   de um Kaxa pode instalar a extensão de cada um.

Para trocar o token, abra a extensão em **Settings → Extensions** e edite o campo. Para remover, use
**Desinstalar** na mesma tela.

### Alternativa: configuração manual

Use só se a extensão não instalar. Este caminho exige o **Node.js** (versão 18.17 ou mais nova,
<https://nodejs.org>) instalado no computador.

1. O `kaxa.mcpb` é um arquivo zip: extraia-o numa pasta fixa (troque a extensão para `.zip` se precisar).
2. No Claude Desktop, abra **Settings → Developer → Edit Config** (`claude_desktop_config.json`) e
   acrescente o bloco abaixo, trocando o caminho, o endereço e o token. Se já houver `"mcpServers"`, acrescente só o
   trecho `"kaxa": { ... }` dentro dele.

```json
{
  "mcpServers": {
    "kaxa": {
      "command": "node",
      "args": ["/caminho/da/pasta/server/index.js"],
      "env": { "KAXA_URL": "https://endereco-do-seu-kaxa", "KAXA_TOKEN": "SEU_TOKEN_AQUI" }
    }
  }
}
```

3. Salve o arquivo e **feche o Claude Desktop por completo** (inclusive da bandeja do sistema).
   Depois abra de novo.

## 4. Testar

1. Numa conversa nova, clique no ícone de ferramentas: deve aparecer **kaxa** com as ferramentas
   abaixo que o token permite.
2. Peça: *"Use o kaxa para conferir o meu token"*. O Claude chama `descrever-token` e mostra as
   áreas liberadas.

| Ferramenta | O que faz |
|---|---|
| `descrever-token` | Mostra o nome do token e as áreas liberadas |
| `listar-produtos` / `buscar-produto` | Produtos, com estoque e custo se o token permitir |
| `listar-categorias` / `listar-familias` | Categorias e famílias de produtos |
| `listar-anuncios` / `buscar-anuncio` | Anúncios com descrição, fotos, preço, quantidade e o produto do estoque vinculado (SKU e estoque) |
| `listar-vendas` / `buscar-venda` | Vendas do ML e manuais (sem nome do comprador) |
| `resumo-financeiro` / `lucro-por-agrupamento` / `itens-sem-custo` | Faturamento, lucro e vendas sem custo |
| `lancamentos-financeiro` | Cada item vendido com faturamento, custo, tarifa, frete e lucro |
| `vendas-por-regiao` | Vendas e faturamento por UF e cidade de entrega |
| `listar-compras` / `buscar-compra` | Compras de estoque, com custo se o token permitir |
| `desempenho-anuncios` | Visitas no Mercado Livre, vendas e conversão de cada anúncio |
| `visitas-diarias-anuncio` | Visitas e vendas por dia de um anúncio |
| `simular-preco` | Lucro e margem de um anúncio a outro preço, com a tarifa real do ML |
| `cobertura-estoque` | Quantos dias o estoque dura, o que acabou e o que está parado |

Com **Leitura e escrita**, aparecem também:

| Área | Ferramentas |
|---|---|
| Produtos | `cadastrar-produto`, `editar-produto` (quantidade exige Estoque; custo exige Custos), `excluir-produto` (exige também Estoque) |
| Categorias | `cadastrar-categoria`; com Produtos: `editar-categoria`, `importar-atributos-categoria`, `excluir-categoria` |
| Famílias | `cadastrar-familia`, `editar-familia`, `vincular-produto-familia`, `desvincular-produto-familia`, `excluir-familia` |
| Anúncios | `validar-anuncio`, `criar-anuncio`, `editar-anuncio`, `alterar-status-anuncio`, `adicionar-variacoes-anuncio`, `vincular-anuncio`, `sincronizar-anuncio`, `excluir-anuncio`; com Produtos: `salvar-dados-fiscais-anuncio` |
| Tabelas de medidas | `criar-tabela-medidas`, `acrescentar-linha-tabela-medidas`, `excluir-tabela-medidas` |
| Vendas (com Estoque) | `registrar-venda-manual`, `editar-venda-manual`, `cancelar-venda-manual`, `excluir-venda-manual`, `sincronizar-vendas` |

As de apoio à leitura (`buscar-categoria`, `buscar-categorias-ml`, `atributos-categoria-ml`,
`buscar-familia`, `variacoes-disponiveis-anuncio`, `dados-fiscais-anuncio`, `listar-tabelas-medidas`,
`situacao-tabela-medidas`, `modelo-linha-tabela-medidas`, `documentos-venda`) seguem a leitura da área.
Financeiro e Compras só têm leitura.

O que altera anúncio vale na hora no Mercado Livre. O Claude Desktop pede permissão antes de cada
ferramenta: em ferramentas que alteram dados, não marque **permitir sempre**.

### Análises prontas

No Claude, clique no **+** da caixa de mensagem → **Kaxa** e escolha uma análise:

| Análise | O que entrega |
|---|---|
| Análise da semana | Totais contra a semana anterior e até 5 ações por impacto |
| O que repor | Lista de compra por família e tamanho para N dias de venda |
| Anúncios com problema | Anúncios com visita sem venda e anúncios sem visita, com a causa provável |
| Simular preço | Lucro e margem no preço novo e quanto precisa vender a mais |
| Onde eu vendo | Estados e cidades que mais compram e o que mudou |

As análises de visitas e de preço consultam o Mercado Livre: exigem a conta conectada no Kaxa, e as
visitas chegam com algumas horas de atraso.

Nunca saem pela integração: nome e apelido do comprador, endereço, fornecedor, chave e observação
das notas de compra, usuários do sistema e a conexão com o Mercado Livre. Também não há ferramenta para tokens, senha,
conexão do Mercado Livre, envio de arquivos, entrada por NF-e nem campanhas.

## 5. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "kaxa" não aparece nas ferramentas | JSON inválido (vírgula ou aspas) ou o Claude não foi fechado de verdade. Veja **Settings → Developer**, que mostra o erro. |
| Erro `node` não encontrado (manual) | Node.js não instalado, ou o Claude foi aberto antes da instalação. Reinicie o computador. |
| `401` / token inválido | Token copiado errado, expirado, revogado ou gerado em outro Kaxa. Gere outro no site do campo **Endereço do Kaxa**. |
| Endereço do Kaxa inválido | O endereço precisa começar com `https://` (`http://` só vale na própria máquina). |
| Uma ferramenta não aparece, ou `403` | O token não permite. Gere outro com a área e o nível certos e reabra o Claude. |
| `429` | Mais de 60 chamadas no mesmo minuto. Espere um minuto. |

## 6. Segurança

- Na extensão, o token fica guardado pelo Claude Desktop. Na configuração manual, ele fica escrito
  no `claude_desktop_config.json`: não compartilhe esse arquivo.
- Para cortar o acesso, revogue o token em **Configurações → Tokens de integração**. Vale na hora.
- O bloqueio é feito pelo servidor em cada chamada; esconder a ferramenta é uma segunda camada.
- Cada chamada fica registrada no Kaxa com o token usado.

## 7. Gerar uma versão nova da extensão

Quando a API de integração ganhar rotas novas, a extensão já as enxerga sozinha (ela pergunta ao
servidor o que o token permite ao abrir). Só é preciso gerar outro `kaxa.mcpb` se mudar o servidor da extensão, o ícone ou
os textos. Para isso, em `integracoes/claude-desktop/`, suba o `version` do `manifest.json` e rode
`npm run pack`.

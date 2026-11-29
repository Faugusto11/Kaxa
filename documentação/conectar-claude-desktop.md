# Conectar o Kaxa ao Claude Desktop

Com esta conexão, o Claude (app de computador) consulta produtos, anúncios, vendas e o financeiro do
Kaxa direto na conversa. Exemplo: *"qual produto deu mais lucro em novembro?"*.

- Funciona em qualquer lugar com internet, mas só no computador onde foi configurado (não no
  celular nem no claude.ai).
- É **somente leitura**: o Claude não altera nada no Kaxa nem no Mercado Livre.

## 1. Pré-requisito

**Claude Desktop** instalado: <https://claude.ai/download>.

## 2. Gerar o token no Kaxa

1. Entre no Kaxa e abra **Configurações**.
2. Em **Acesso externo ao sistema → Tokens de integração**, clique em **Novo token**.
3. Preencha:
   - **Nome:** por exemplo, `Claude Desktop`.
   - **Validade:** 30 dias, 90 dias ou 1 ano.
   - **Acesso:** marque **Leitura** só nas áreas que o Claude pode ver. Deixe em **Sem acesso** o
     que ele não deve ver (por exemplo, **Custos**, se não quiser expor custo e lucro).
4. Clique em **Gerar token** e **copie o token**. Ele aparece só uma vez.

> Para ver resumo e lucro do Financeiro, o token precisa de **Faturamento e lucro** e de **Custos**.

## 3. Instalar a extensão Kaxa

1. No Kaxa, em **Configurações → Conexões → Tokens de integração**, clique em **Baixar extensão** (arquivo
   `kaxa.mcpb`).
2. No Claude Desktop, abra **Configurações → Extensões → Configurações avançadas → Instalar extensão…** e
   escolha o arquivo. Dois cliques nele, ou arrastá-lo para **Extensões**, também funcionam.
3. Clique em **Instalar** e, no campo **Token de integração**, cole o token copiado.
4. Confira que a extensão **Kaxa** está ativada em **Settings → Extensions**.

Para trocar o token, abra a extensão em **Settings → Extensions** e edite o campo. Para remover, use
**Desinstalar** na mesma tela.

### Alternativa: configuração manual

Use só se a extensão não instalar. Este caminho exige o **Node.js** (versão 18 ou mais nova,
<https://nodejs.org>) instalado no computador.

1. No Claude Desktop, abra **Settings → Developer → Edit Config**. Isso abre o arquivo
   `claude_desktop_config.json`:
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Linux: `~/.config/Claude/claude_desktop_config.json`
2. Cole o conteúdo abaixo, trocando `SEU_TOKEN_AQUI` pelo token copiado. Se o arquivo já tiver um
   bloco `"mcpServers"`, acrescente só o trecho `"kaxa": { ... }` dentro dele.

```json
{
  "mcpServers": {
    "kaxa": {
      "command": "npx",
      "args": ["-y", "@ivotoby/openapi-mcp-server"],
      "env": {
        "API_BASE_URL": "https://dev.modamym.com.br/api/integracao/v1",
        "OPENAPI_SPEC_PATH": "https://dev.modamym.com.br/api/integracao/v1/openapi.json",
        "API_HEADERS": "Authorization:Bearer SEU_TOKEN_AQUI"
      }
    }
  }
}
```

3. Salve o arquivo e **feche o Claude Desktop por completo** (inclusive da bandeja do sistema).
   Depois abra de novo.

## 4. Testar

1. Numa conversa nova, clique no ícone de ferramentas: deve aparecer **kaxa** com as ferramentas
   abaixo.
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
das notas de compra, usuários do sistema e a conexão com o Mercado Livre.

## 5. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "kaxa" não aparece nas ferramentas | JSON inválido (vírgula ou aspas) ou o Claude não foi fechado de verdade. Veja **Settings → Developer**, que mostra o erro. |
| Erro `npx` não encontrado (manual) | Node.js não instalado, ou o Claude foi aberto antes da instalação. Reinicie o computador. |
| `401` / token inválido | Token copiado errado, expirado ou revogado. Gere outro. |
| `403` em uma ferramenta | O token não tem acesso àquela área. Gere um token com a área marcada. |
| `429` | Mais de 60 chamadas no mesmo minuto. Espere um minuto. |
| `404` em todas as ferramentas | `API_BASE_URL` sem o final `/api/integracao/v1`. |

## 6. Segurança

- Na extensão, o token fica guardado pelo Claude Desktop. Na configuração manual, ele fica escrito
  no `claude_desktop_config.json`: não compartilhe esse arquivo.
- Para cortar o acesso, revogue o token em **Configurações → Tokens de integração**. Vale na hora.
- Cada chamada fica registrada no Kaxa com o token usado.

## 7. Gerar uma versão nova da extensão

Quando a API de integração ganhar rotas novas, a extensão já as enxerga sozinha (ela lê a spec do
servidor ao abrir). Só é preciso gerar outro `kaxa.mcpb` se mudar o endereço do servidor, o ícone ou
os textos. Para isso, em `integracoes/claude-desktop/`, suba o `version` do `manifest.json` e rode
`npm run pack`.

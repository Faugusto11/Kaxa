# Exposição pública do endpoint de notificações do Mercado Livre

> Levantado em 17/09/2026, ao escrever a seção 7.4 (Segurança e hospedagem) da documentação do TCC.
> **Atualizado em 02/10/2026 (#49):** os itens 2, 3 e 4 de "O que fazer" estão implementados no
> código (detalhes na seção 11 de `referencias-api-mercado-livre/regras-e-uso-da-api.md`). Falta o
> item 1, que é configuração do proxy do host e só faz sentido quando o sistema sair do endereço
> público — o trecho pronto está no fim deste arquivo.

## Contexto

Hoje o sistema está publicado em `dev.modamym.com.br`, acessível pela internet, porque é assim que
a demonstração do TCC funciona. Ao fim do projeto, a publicação passa a ficar restrita à rede local
da Modamym — **exceto** o endereço que recebe as notificações do Mercado Livre
(`POST /api/integracoes/mercado-livre/eventos`), que precisa continuar alcançável de fora, já que é
o servidor do ML que chama o nosso.

Esse endereço é, portanto, a única superfície de ataque que sobra. Ele é público por necessidade:
o ML não manda cookie de sessão, então a rota fica fora de `exigirAutenticacao` (ver o comentário
em `backend/src/routes/integracoesMercadoLivre.ts`).

## O que já protege

- **O corpo da notificação não é fonte de dados.** A notificação só informa que um recurso mudou;
  `processarPedido`/`processarItem` buscam o recurso na API do ML com o nosso token. Não há como
  injetar uma venda ou um preço forjado pelo corpo da requisição.
- **Conferência de conta.** `validarNotificacaoDaContaConectada()` compara `user_id` e
  `application_id` com o que está em `configuracao_sistema`/`token_mercado_livre`; o que não bate é
  registrado como `ignorada`.
- **Baixa e estorno de estoque idempotentes**, guardados por `venda.baixa_estoque_aplicada_venda` —
  reenviar a mesma notificação não duplica efeito.
- **Resposta constante.** Responde `200` antes de processar e sempre o mesmo `200`, sem devolver o
  resultado — não serve de oráculo para quem estiver sondando.

## Os riscos que sobram

1. **Crescimento sem limite da tabela de auditoria.** Toda requisição com o formato esperado grava
   uma linha em `notificacao_mercado_livre`, inclusive as ignoradas, e a rota não tem limite de
   taxa. É negação de serviço por disco cheio, e é o risco mais concreto.
2. **Consumo da cota da API do ML com o nosso token.** `user_id` e `application_id` não são
   segredos: o id do vendedor aparece nos anúncios públicos e o `client_id` aparece na URL de
   autorização do OAuth. Quem juntar os dois consegue fazer o servidor buscar recursos na API do ML
   repetidamente.
3. **O escopo da abertura depende do proxy, não da aplicação.** Se o host ficar acessível de fora
   para entregar essa rota, tudo o que responder na mesma porta vai junto, a menos que o nginx
   público libere apenas aquele caminho.

## O que fazer, em ordem de custo

1. **Liberar só o caminho exato** no nginx público (`location = /api/integracoes/mercado-livre/eventos`,
   apenas `POST`), negando o restante. Sem isso os demais itens não importam.
2. **Limite de taxa** (`limit_req`) nessa rota. O ML manda uma notificação por evento; volume acima
   disso não é o ML.
3. **Segredo no caminho.** A URL de notificação é cadastrada por nós no painel de desenvolvedores do
   ML, então pode carregar um trecho aleatório (`.../eventos/<token>`). Resolve 1 e 2 de uma vez,
   porque quem não conhece o caminho não chega ao código.
4. **Expurgo periódico** de `notificacao_mercado_livre`, mantendo uma janela de auditoria.

## Situação (02/10/2026)

| Item | Estado |
| --- | --- |
| 1. Liberar só o caminho no proxy público | **pendente** — config do host, ver trecho abaixo |
| 2. Limite de taxa | feito na aplicação: 120/min global, acima disso `429` |
| 3. Segredo no caminho | feito: gerado sozinho com as credenciais do app, conferido no ML pela tela de Configurações; caminho errado dá `404` sem tocar o banco de auditoria |
| 4. Expurgo da auditoria | feito: mais de 90 dias, diário |

Trecho para o proxy do host quando o resto do sistema sair da internet (o `proxy_pass` aponta para
a porta do frontend, cujo nginx já repassa `/api` ao backend). `^~` casa o prefixo — o segredo vem
depois dele —, e todo o resto do `server` público responde 404:

```nginx
location ^~ /api/integracoes/mercado-livre/eventos/ {
    limit_except POST { deny all; }
    proxy_pass http://127.0.0.1:5780;
    proxy_set_header Host            $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}

location / {
    return 404;
}
```

## Alternativa sem nada exposto

Não abrir porta nenhuma e reconciliar de dentro para fora: `POST /api/vendas/sincronizar-ml` e
`POST /api/anuncios/sincronizar-ml` já existem e hoje só são chamados uma vez, depois do OAuth
manual. Uma tarefa agendada na rede da loja chamando esses endpoints substituiria os webhooks.

Preço: atualização deixa de ser imediata e o consumo da cota da API do ML passa a ser constante em
vez de proporcional aos eventos.

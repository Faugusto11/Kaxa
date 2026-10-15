# Exposição pública do endpoint de notificações do Mercado Livre

> Levantado em 17/09/2026, ao escrever a seção 7.4 (Segurança e hospedagem) da documentação do TCC.
> **Atualizado em 02/10/2026 (#49):** os itens 2, 3 e 4 de "O que fazer" estão implementados no
> código (detalhes na seção 11 de `referencias-api-mercado-livre/regras-e-uso-da-api.md`). Falta o
> item 1, que é configuração do proxy do host e só faz sentido quando o sistema sair do endereço
> público — o trecho pronto está no fim deste arquivo.
> **Atualizado em 15/10/2026:** o item 1 virou **requisito final, a aplicar depois da entrega e da
> apresentação do TCC** (decisão do Felipe). Até lá o sistema continua público para a demonstração.
> A configuração completa do server390 e o roteiro de ativação estão em "Requisito final" no fim
> deste arquivo.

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
| 1. Liberar só o caminho no proxy público | **requisito final, após entrega e apresentação** — ver "Requisito final" abaixo |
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

## Requisito final: fechar o sistema para a internet (após entrega e apresentação)

**Quando:** depois da entrega e da apresentação do TCC, não antes. Enquanto houver demonstração de
fora da loja, `dev.modamym.com.br` continua aberto.

**Resultado esperado:** quem vem da internet só alcança `POST /api/integracoes/mercado-livre/eventos/<segredo>`
e recebe `404` em todo o resto; quem está na rede da loja continua usando o sistema normalmente,
pelo mesmo endereço.

### Onde fica

No server390 o proxy público é o nginx do próprio host, em
`/etc/nginx/sites-available/dev.modamym.com.br` (link em `sites-enabled`). Hoje o bloco `443`
repassa tudo (`location /`) para `127.0.0.1:5780`, a porta do container do frontend, cujo nginx
repassa `/api` ao backend. Backend (`9578`) e frontend (`5780`) já só escutam em `127.0.0.1`, então
o nginx do host é a única porta de entrada, e é só ele que muda.

### Configuração completa

O bloco `80` (redirecionamento para HTTPS) fica **como está**: é por ele que o Certbot renova o
certificado. Só o bloco `443` muda, e o `geo` entra no topo do arquivo (o arquivo é incluído no
contexto `http`, onde o `geo` precisa ficar):

```nginx
# Rede da loja. Conferir a faixa real antes de ativar (no server390 é 192.168.76.0/24).
geo $rede_local_modamym {
    default         0;
    127.0.0.1       1;
    192.168.76.0/24 1;
}

server {
    listen 80;
    server_name dev.modamym.com.br;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name dev.modamym.com.br;

    ssl_certificate /etc/letsencrypt/live/dev.modamym.com.br/fullchain.pem; # managed by Certbot
    ssl_certificate_key /etc/letsencrypt/live/dev.modamym.com.br/privkey.pem; # managed by Certbot
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Notificações do Mercado Livre: única rota aberta à internet. O segredo vem depois do prefixo;
    # caminho errado já dá 404 na aplicação, e o limite de taxa também está nela (120/min).
    location ^~ /api/integracoes/mercado-livre/eventos/ {
        limit_except POST { deny all; }
        proxy_pass http://127.0.0.1:5780;
        proxy_set_header Host              $host;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Todo o resto (telas, API, /uploads, callback do OAuth): só a rede da loja.
    location / {
        if ($rede_local_modamym = 0) { return 404; }

        proxy_pass http://127.0.0.1:5780;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
```

`404` em vez de `403` de propósito: quem sonda de fora não fica sabendo que existe um sistema
atrás daquele endereço.

### Ativar

Numa única elevação no server390 (ver "Deploy" no `CLAUDE.md`):

1. Backup: `cp /etc/nginx/sites-available/dev.modamym.com.br /etc/nginx/sites-available/dev.modamym.com.br.bak-<data>`
2. Substituir o conteúdo pelo bloco acima.
3. `nginx -t` e, só se passar, `systemctl reload nginx`.

### Conferir

- **De fora** (4G do celular, por exemplo): `https://dev.modamym.com.br/` responde `404`;
  `curl -X POST https://dev.modamym.com.br/api/integracoes/mercado-livre/eventos/<segredo>` responde
  `200`; um `GET` no mesmo caminho é recusado.
- **Da rede da loja:** o sistema abre e o login funciona.
- **Notificações:** a próxima notificação do ML aparece em `notificacao_mercado_livre` (ou em
  Configurações > Conexões).
- **Certificado:** `certbot renew --dry-run` continua passando.

### Pontos de atenção

- **Acesso de dentro pelo nome público (hairpin NAT).** Se o roteador da loja resolve
  `dev.modamym.com.br` para o IP público e faz o retorno pela NAT, o nginx pode ver o IP do roteador
  (ou o público) em vez do IP do computador, e a loja levaria `404`. Conferir no
  `/var/log/nginx/access.log` qual IP chega ao acessar de dentro; se não for da faixa
  `192.168.76.0/24`, resolver o nome para `192.168.76.140` no DNS do roteador (ou no `hosts` das
  máquinas da loja), em vez de liberar o IP público no `geo`, porque isso abriria para a internet.
- **Reconectar a conta do ML (OAuth).** O `GET /callback` volta para `FRONTEND_URL`, que é
  `https://dev.modamym.com.br`. Funciona porque o redirecionamento acontece no navegador de quem
  conectou, que está na rede da loja. A URL de redirecionamento cadastrada no app do ML não muda.
- **Desfazer:** voltar o backup do passo 1, `nginx -t` e `systemctl reload nginx`.

## Alternativa sem nada exposto

Não abrir porta nenhuma e reconciliar de dentro para fora: `POST /api/vendas/sincronizar-ml` e
`POST /api/anuncios/sincronizar-ml` já existem e hoje só são chamados uma vez, depois do OAuth
manual. Uma tarefa agendada na rede da loja chamando esses endpoints substituiria os webhooks.

Preço: atualização deixa de ser imediata e o consumo da cota da API do ML passa a ser constante em
vez de proporcional aos eventos.

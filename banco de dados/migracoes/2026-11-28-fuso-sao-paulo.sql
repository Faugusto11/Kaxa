-- Banco e backend passam a rodar em America/Sao_Paulo (antes UTC), o mesmo fuso do nginx.
-- Converte para horário de Brasília (-3h, sem horário de verão desde 2019) as datas que estavam em UTC.
-- Ficam como estão: venda manual (grava a hora digitada) e entrada de NF-e (grava só o dia, 00:00).
-- Rodar com o backend parado e ANTES de subir os containers com TZ novo. Só age enquanto o banco
-- ainda está em UTC, então rodar de novo depois da troca não muda nada.
update venda set data_venda = data_venda - interval 3 hour
 where cod_venda not like 'MANUAL-%' and @@system_time_zone = 'UTC';
update entrada_estoque set data_entrada_estoque = data_entrada_estoque - interval 3 hour
 where time(data_entrada_estoque) <> '00:00:00' and @@system_time_zone = 'UTC';
update notificacao_mercado_livre set recebida_em_notificacao_mercado_livre = recebida_em_notificacao_mercado_livre - interval 3 hour
 where @@system_time_zone = 'UTC';
update alerta set criado_em_alerta = criado_em_alerta - interval 3 hour where @@system_time_zone = 'UTC';
update notificacao set data_notificacao = data_notificacao - interval 3 hour where @@system_time_zone = 'UTC';
update configuracao_sistema set webhook_ml_confirmado_em_configuracao_sistema = webhook_ml_confirmado_em_configuracao_sistema - interval 3 hour
 where @@system_time_zone = 'UTC';
update token_mercado_livre set data_expiracao_token_mercado_livre = data_expiracao_token_mercado_livre - interval 3 hour
 where @@system_time_zone = 'UTC';
update promocao_anuncio set
    inicio_promocao_anuncio = inicio_promocao_anuncio - interval 3 hour,
    fim_promocao_anuncio = fim_promocao_anuncio - interval 3 hour,
    atualizado_em_promocao_anuncio = atualizado_em_promocao_anuncio - interval 3 hour
 where @@system_time_zone = 'UTC';
update token_integracao_externa set
    data_criacao_token_integracao_externa = data_criacao_token_integracao_externa - interval 3 hour,
    data_expiracao_token_integracao_externa = data_expiracao_token_integracao_externa - interval 3 hour,
    data_revogacao_token_integracao_externa = data_revogacao_token_integracao_externa - interval 3 hour,
    data_ultimo_uso_token_integracao_externa = data_ultimo_uso_token_integracao_externa - interval 3 hour
 where @@system_time_zone = 'UTC';
update uso_token_integracao_externa set data_uso_token_integracao_externa = data_uso_token_integracao_externa - interval 3 hour
 where @@system_time_zone = 'UTC';

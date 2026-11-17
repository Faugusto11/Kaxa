-- Revamp do Financeiro (#69) em banco que já existe. O kanzas-bd.sql só roda em volume vazio.
-- Idempotente: pode rodar de novo sem erro.
alter table configuracao_sistema
    add column if not exists mostrar_notificacoes_configuracao_sistema boolean not null default true,
    add column if not exists som_notificacoes_configuracao_sistema boolean not null default true;

create table if not exists alerta (
    id_alerta int auto_increment primary key,
    nome_alerta varchar(80) null,
    indicador_alerta enum('faturamento', 'vendas', 'unidades', 'ticket', 'lucro') not null,
    condicao_alerta enum('meta', 'acima', 'abaixo') not null,
    valor_alerta decimal(12, 2) not null,
    janela_alerta enum('dia', 'mes', 'ano') not null,
    aviso_percentual_alerta tinyint unsigned not null default 100,
    disparado_alerta boolean not null default false,
    criado_em_alerta datetime not null default current_timestamp,
    constraint chk_alerta_valor check (valor_alerta > 0),
    constraint chk_alerta_aviso check (aviso_percentual_alerta between 1 and 100)
);

create table if not exists notificacao (
    id_notificacao int auto_increment primary key,
    origem_notificacao enum('mercado_livre', 'sistema', 'alerta') not null,
    grupo_notificacao enum('alertas', 'vendas', 'geral') not null,
    tipo_notificacao varchar(40) not null,
    titulo_notificacao text not null,
    texto_notificacao text not null,
    link_notificacao varchar(255) null,
    id_alerta int null,
    lida_notificacao boolean not null default false,
    data_notificacao datetime not null default current_timestamp,
    chave_notificacao varchar(150) null,
    unique key uq_notificacao_chave (chave_notificacao),
    key idx_notificacao_data (data_notificacao),
    constraint fk_notificacao_alerta foreign key (id_alerta) references alerta(id_alerta) on delete set null
);

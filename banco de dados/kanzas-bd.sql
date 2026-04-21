create database if not exists kanzas_bd
    default character set utf8mb4
    default collate utf8mb4_unicode_ci;

use kanzas_bd;

-- ==========================================
-- Catalogo
-- ==========================================

-- Familia agrupa produtos equivalentes que podem ser anunciados juntos.
create table familia (
    id_familia int auto_increment primary key,
    nome_familia varchar(255) not null,

    unique key uk_familia_nome (nome_familia)
);

-- Categoria define o tipo do produto e quais atributos ele pode usar.
create table categoria (
    id_categoria int auto_increment primary key,
    nome_categoria varchar(120) not null,

    unique key uk_categoria_nome (nome_categoria)
);

-- Produto representa uma variação real do estoque, com SKU e quantidade próprios.
-- Ex: "Nike Air Force azul 40" e "Nike Air Force azul 42" são produtos diferentes.
create table produto (
    id_produto int auto_increment primary key,
    id_familia int null,
    id_categoria int not null,
    nome_produto varchar(255) not null,
    quantidade_produto int not null default 0,
    custo_produto decimal(10,2) not null default 0.00,
    sku_produto varchar(80) not null,
    gtin_produto varchar(14),
    ncm_produto varchar(8),
    cest_produto varchar(7),

    unique key uk_produto_sku (sku_produto),
    unique key uk_produto_familia (id_produto, id_familia),
    key idx_produto_familia (id_familia),
    key idx_produto_categoria (id_categoria),
    key idx_produto_gtin (gtin_produto),

    constraint fk_produto_familia
        foreign key (id_familia)
        references familia(id_familia)
        on delete set null
        on update cascade,

    constraint fk_produto_categoria
        foreign key (id_categoria)
        references categoria(id_categoria)
        on delete restrict
        on update cascade,

    constraint chk_produto_quantidade
        check (quantidade_produto >= 0),

    constraint chk_produto_custo
        check (custo_produto >= 0)
);

-- ==========================================
-- Atributos de produto
-- ==========================================

-- Atributo é uma característica reutilizável, como Cor, Tamanho ou Volume.
create table atributo (
    id_atributo int auto_increment primary key,
    nome_atributo varchar(120) not null,

    unique key uk_atributo_nome (nome_atributo)
);

-- Liga categorias a atributos e define regras de preenchimento/exibição.
create table categoria_atributo (
    id_categoria_atributo int auto_increment primary key,
    id_categoria int not null,
    id_atributo int not null,
    obrigatorio_categoria_atributo boolean not null default false,
    variante_categoria_atributo boolean not null default false,
    ordem_categoria_atributo int not null default 0,

    unique key uk_categoria_atributo (id_categoria, id_atributo),
    key idx_categoria_atributo_atributo (id_atributo),

    constraint fk_categoria_atributo_categoria
        foreign key (id_categoria)
        references categoria(id_categoria)
        on delete cascade
        on update cascade,

    constraint fk_categoria_atributo_atributo
        foreign key (id_atributo)
        references atributo(id_atributo)
        on delete restrict
        on update cascade
);

-- Unidade padroniza medidas usadas em opções ou valores livres, como ml, kg e BR.
create table unidade (
    id_unidade int auto_increment primary key,
    nome_unidade varchar(40) not null,

    unique key uk_unidade_nome (nome_unidade)
);

-- Opção cadastrada de um atributo, como Azul, Preto, 40 ou 75 ml.
create table atributo_opcao (
    id_atributo_opcao int auto_increment primary key,
    id_atributo int not null,
    id_unidade int null,
    valor_atributo_opcao varchar(120) not null,

    unique key uk_atributo_opcao_valor (id_atributo, valor_atributo_opcao, id_unidade),
    key idx_atributo_opcao_unidade (id_unidade),

    constraint fk_atributo_opcao_atributo
        foreign key (id_atributo)
        references atributo(id_atributo)
        on delete cascade
        on update cascade,

    constraint fk_atributo_opcao_unidade
        foreign key (id_unidade)
        references unidade(id_unidade)
        on delete restrict
        on update cascade
);

-- Valor efetivo de um atributo em um produto.
-- Aceita opção cadastrada ou valor livre, para manter o modelo flexível.
create table produto_atributo_opcao (
    id_produto_atributo_opcao int auto_increment primary key,
    id_produto int not null,
    id_atributo int not null,
    id_atributo_opcao int null,
    id_unidade int null,
    valor_produto_atributo_opcao varchar(255) null,

    unique key uk_produto_atributo (id_produto, id_atributo),
    key idx_produto_atributo_atributo (id_atributo),
    key idx_produto_atributo_opcao (id_atributo_opcao),
    key idx_produto_atributo_unidade (id_unidade),

    constraint fk_produto_atributo_produto
        foreign key (id_produto)
        references produto(id_produto)
        on delete cascade
        on update cascade,

    constraint fk_produto_atributo_atributo
        foreign key (id_atributo)
        references atributo(id_atributo)
        on delete restrict
        on update cascade,

    constraint fk_produto_atributo_opcao
        foreign key (id_atributo_opcao)
        references atributo_opcao(id_atributo_opcao)
        on delete restrict
        on update cascade,

    constraint fk_produto_atributo_unidade
        foreign key (id_unidade)
        references unidade(id_unidade)
        on delete restrict
        on update cascade,

    constraint chk_produto_atributo_valor
        check (
            id_atributo_opcao is not null
            or valor_produto_atributo_opcao is not null
        )
);

-- ==========================================
-- Anuncios no Mercado Livre
-- ==========================================

-- Anuncio representa a publicação geral no Mercado Livre, ligada a uma família.
create table anuncio (
    id_anuncio int auto_increment primary key,
    id_familia int not null,
    codigo_anuncio varchar(80) not null,
    tipo_anuncio enum('classico', 'premium') not null,
    descricao_anuncio text not null,
    status_anuncio enum('rascunho', 'ativo', 'pausado', 'encerrado') not null default 'rascunho',

    unique key uk_anuncio_codigo (codigo_anuncio),
    unique key uk_anuncio_familia (id_anuncio, id_familia),
    key idx_anuncio_familia (id_familia),

    constraint fk_anuncio_familia
        foreign key (id_familia)
        references familia(id_familia)
        on delete restrict
        on update cascade
);

-- Anuncio_item representa cada produto/SKU publicado dentro de um anúncio.
-- Aqui ficam o código da variação, preço, estoque anunciado e status do item.
create table anuncio_item (
    id_anuncio_item int auto_increment primary key,
    id_anuncio int not null,
    id_familia int not null,
    id_produto int not null,
    codigo_anuncio_item varchar(80) not null,
    valor_venda_anuncio_item decimal(10,2) not null,
    quantidade_anuncio_item int not null default 0,
    status_anuncio_item enum('ativo', 'pausado', 'encerrado') not null default 'ativo',

    unique key uk_anuncio_item_codigo (codigo_anuncio_item),
    unique key uk_anuncio_item_produto (id_anuncio, id_produto),
    key idx_anuncio_item_familia (id_familia),
    key idx_anuncio_item_produto (id_produto),

    constraint fk_anuncio_item_anuncio
        foreign key (id_anuncio, id_familia)
        references anuncio(id_anuncio, id_familia)
        on delete cascade
        on update cascade,

    constraint fk_anuncio_item_produto
        foreign key (id_produto, id_familia)
        references produto(id_produto, id_familia)
        on delete restrict
        on update cascade,

    constraint chk_anuncio_item_valor
        check (valor_venda_anuncio_item >= 0),

    constraint chk_anuncio_item_quantidade
        check (quantidade_anuncio_item >= 0)
);

-- Imagem pertence ao item anunciado, não ao cadastro interno do produto.
create table imagem (
    id_imagem int auto_increment primary key,
    id_anuncio_item int not null,
    url_imagem varchar(500) not null,
    ordem_exibicao_imagem int not null default 0,

    key idx_imagem_anuncio_item (id_anuncio_item),

    constraint fk_imagem_anuncio_item
        foreign key (id_anuncio_item)
        references anuncio_item(id_anuncio_item)
        on delete cascade
        on update cascade
);

-- Regra de negócio: cada anuncio_item deve ter pelo menos uma imagem.
-- Essa obrigatoriedade deve ser validada no fluxo da aplicação ao publicar ou ativar o anúncio.

-- ==========================================
-- Entrada de estoque
-- ==========================================

-- Entrada_estoque registra a origem da entrada: NF-e ou cadastro manual.
create table entrada_estoque (
    id_entrada_estoque int auto_increment primary key,
    origem_entrada_estoque enum('NFE', 'MANUAL') not null,
    chave_nfe_entrada_estoque varchar(44) null,
    fornecedor_entrada_estoque varchar(255) not null,
    data_entrada_estoque datetime not null default current_timestamp,
    observacao_entrada_estoque text not null,

    unique key uk_entrada_estoque_chave_nfe (chave_nfe_entrada_estoque),

    constraint chk_entrada_estoque_origem
        check (
            (origem_entrada_estoque = 'NFE' and chave_nfe_entrada_estoque is not null)
            or origem_entrada_estoque = 'MANUAL'
        )
);

-- Entrada_estoque_item registra quais produtos entraram, em qual quantidade e custo.
create table entrada_estoque_item (
    id_entrada_estoque_item int auto_increment primary key,
    id_entrada_estoque int not null,
    id_produto int not null,
    quantidade_entrada_estoque_item int not null,
    custo_unitario_entrada_item decimal(10,2) not null,

    key idx_entrada_item_entrada (id_entrada_estoque),
    key idx_entrada_item_produto (id_produto),

    constraint fk_entrada_item_entrada
        foreign key (id_entrada_estoque)
        references entrada_estoque(id_entrada_estoque)
        on delete cascade
        on update cascade,

    constraint fk_entrada_item_produto
        foreign key (id_produto)
        references produto(id_produto)
        on delete restrict
        on update cascade,

    constraint chk_entrada_item_quantidade
        check (quantidade_entrada_estoque_item > 0),

    constraint chk_entrada_item_custo
        check (custo_unitario_entrada_item >= 0)
);

-- ==========================================
-- Vendas
-- ==========================================

-- Venda representa o pedido recebido do Mercado Livre.
create table venda (
    id_venda int auto_increment primary key,
    cod_venda varchar(80) not null,
    estado_venda varchar(2) not null,
    cidade_venda varchar(100) not null,
    data_venda datetime not null,
    valor_total_venda decimal(10,2) not null,

    unique key uk_venda_codigo (cod_venda),
    key idx_venda_data (data_venda),
    key idx_venda_estado_cidade (estado_venda, cidade_venda),

    constraint chk_venda_valor_total
        check (valor_total_venda >= 0)
);

-- Venda_item registra cada item vendido e aponta para o item anunciado.
create table venda_item (
    id_venda_item int auto_increment primary key,
    id_venda int not null,
    id_anuncio_item int not null,
    quantidade_venda_item int not null,
    valor_venda_item decimal(10,2) not null,
    custo_venda_item decimal(10,2) not null,

    key idx_venda_item_venda (id_venda),
    key idx_venda_item_anuncio_item (id_anuncio_item),

    constraint fk_venda_item_venda
        foreign key (id_venda)
        references venda(id_venda)
        on delete cascade
        on update cascade,

    constraint fk_venda_item_anuncio_item
        foreign key (id_anuncio_item)
        references anuncio_item(id_anuncio_item)
        on delete restrict
        on update cascade,

    constraint chk_venda_item_quantidade
        check (quantidade_venda_item > 0),

    constraint chk_venda_item_valor
        check (valor_venda_item >= 0),

    constraint chk_venda_item_custo
        check (custo_venda_item >= 0)
);

-- ==========================================
-- Seeds basicos
-- ==========================================

insert into unidade (nome_unidade) values
('un'),
('ml'),
('L'),
('g'),
('kg'),
('BR');

insert into categoria (nome_categoria) values
('Calcados'),
('Roupas'),
('Cosmeticos');

insert into atributo (nome_atributo) values
('Cor'),
('Tamanho'),
('Material'),
('Volume');

insert into atributo_opcao (id_atributo, id_unidade, valor_atributo_opcao) values
(1, null, 'Azul'),
(1, null, 'Branco'),
(1, null, 'Preto'),
(2, 6, '38'),
(2, 6, '39'),
(2, 6, '40'),
(2, 6, '41'),
(2, 6, '42'),
(2, null, 'P'),
(2, null, 'M'),
(2, null, 'G');

insert into categoria_atributo (
    id_categoria,
    id_atributo,
    obrigatorio_categoria_atributo,
    variante_categoria_atributo,
    ordem_categoria_atributo
) values
(1, 1, true, true, 1),
(1, 2, true, true, 2),
(1, 3, false, false, 3),
(2, 1, true, true, 1),
(2, 2, true, true, 2),
(2, 3, false, false, 3),
(3, 4, true, true, 1);

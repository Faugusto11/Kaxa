use kanzas_bd;

-- ==========================================
-- Seeds basicos
-- ==========================================

insert ignore into unidade (nome_unidade) values
('un'),
('ml'),
('L'),
('g'),
('kg'),
('BR');

insert ignore into categoria (nome_categoria) values
('Calcados'),
('Roupas'),
('Cosmeticos');

insert ignore into atributo (nome_atributo) values
('Cor'),
('Tamanho'),
('Material'),
('Volume');

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, null, 'Azul'
from atributo a
where a.nome_atributo = 'Cor';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, null, 'Branco'
from atributo a
where a.nome_atributo = 'Cor';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, null, 'Preto'
from atributo a
where a.nome_atributo = 'Cor';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, u.id_unidade, '38'
from atributo a
join unidade u on u.nome_unidade = 'BR'
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, u.id_unidade, '39'
from atributo a
join unidade u on u.nome_unidade = 'BR'
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, u.id_unidade, '40'
from atributo a
join unidade u on u.nome_unidade = 'BR'
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, u.id_unidade, '41'
from atributo a
join unidade u on u.nome_unidade = 'BR'
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, u.id_unidade, '42'
from atributo a
join unidade u on u.nome_unidade = 'BR'
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, null, 'P'
from atributo a
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, null, 'M'
from atributo a
where a.nome_atributo = 'Tamanho';

insert ignore into atributo_opcao (
    id_atributo,
    id_unidade,
    valor_atributo_opcao
)
select a.id_atributo, null, 'G'
from atributo a
where a.nome_atributo = 'Tamanho';

insert ignore into categoria_atributo (
    id_categoria,
    id_atributo,
    obrigatorio_categoria_atributo,
    variante_categoria_atributo,
    ordem_categoria_atributo
)
select c.id_categoria, a.id_atributo, true, true, 1
from categoria c
join atributo a on a.nome_atributo = 'Cor'
where c.nome_categoria in ('Calcados', 'Roupas');

insert ignore into categoria_atributo (
    id_categoria,
    id_atributo,
    obrigatorio_categoria_atributo,
    variante_categoria_atributo,
    ordem_categoria_atributo
)
select c.id_categoria, a.id_atributo, true, true, 2
from categoria c
join atributo a on a.nome_atributo = 'Tamanho'
where c.nome_categoria in ('Calcados', 'Roupas');

insert ignore into categoria_atributo (
    id_categoria,
    id_atributo,
    obrigatorio_categoria_atributo,
    variante_categoria_atributo,
    ordem_categoria_atributo
)
select c.id_categoria, a.id_atributo, false, false, 3
from categoria c
join atributo a on a.nome_atributo = 'Material'
where c.nome_categoria in ('Calcados', 'Roupas');

insert ignore into categoria_atributo (
    id_categoria,
    id_atributo,
    obrigatorio_categoria_atributo,
    variante_categoria_atributo,
    ordem_categoria_atributo
)
select c.id_categoria, a.id_atributo, true, true, 1
from categoria c
join atributo a on a.nome_atributo = 'Volume'
where c.nome_categoria = 'Cosmeticos';

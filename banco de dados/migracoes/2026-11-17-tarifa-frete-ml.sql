-- Tarifa e frete do Mercado Livre no lucro, em banco que já existe. Idempotente.
-- As vendas antigas ganham os valores na próxima sincronização de vendas.
alter table venda
    add column if not exists frete_venda decimal(10,2) null after valor_total_venda;
alter table venda_item
    add column if not exists tarifa_venda_item decimal(10,2) null after custo_venda_item;

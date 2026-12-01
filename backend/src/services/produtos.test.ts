// npx tsx --test src/services/produtos.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProductModel } from "../models/produtos.js";
import { db } from "../utils/banco.js";
import { exigirPrecoEEstoque } from "./anuncios.js";
import { erroNumerosProduto, serviceEditarProduto, soDigitos } from "./produtos.js";

test.after(() => db.end());

const produto = { nome_produto: "X", quantidade_produto: 1, custo_produto: 2.5 } as ProductModel;
const com = (campos: object) => ({ ...produto, ...campos }) as ProductModel;

test("produto só aceita quantidade inteira, custo e medidas numéricos", () => {
    assert.equal(erroNumerosProduto(produto), null);
    assert.equal(erroNumerosProduto(com({ quantidade_produto: 0, custo_produto: 0 })), null);
    for (const campos of [{ quantidade_produto: 1.5 }, { quantidade_produto: "abc" }, { quantidade_produto: -1 }, { custo_produto: "1a" }, { custo_produto: -1 }, { peso_embalagem_produto: 0 }]) {
        assert.ok(erroNumerosProduto(com(campos)), JSON.stringify(campos));
    }
});

test("edição recusa quantidade ou custo apagados em vez de gravar zero", async () => {
    assert.equal((await serviceEditarProduto(com({ quantidade_produto: null }))).status, 400);
    assert.equal((await serviceEditarProduto(com({ custo_produto: null }))).status, 400);
});

test("edição grava a diferença, e não a quantidade da tela", async (t) => {
    let valores: unknown[] = [];
    t.mock.method(db, "query", async (sql: string, v: unknown[]) => {
        if (/^\s*UPDATE produto SET/.test(sql)) { valores = v; return { affectedRows: 1 }; }
        return [{ id_categoria: 1, quantidade_produto: 8 }];
    });
    // A tela mostrava 10, uma venda baixou para 8 e o usuário corrigiu para 12: soma 2.
    await serviceEditarProduto(com({ id_produto: 1, id_categoria: 1, quantidade_produto: 12, quantidade_anterior: 10 }));
    assert.equal(valores[3], 2);
    await serviceEditarProduto(com({ id_produto: 1, id_categoria: 1, quantidade_produto: 12 }));
    assert.equal(valores[3], 4);
});

test("código guarda só dígitos", () => {
    assert.equal(soDigitos("3304.99.90", 8), "33049990");
    assert.equal(soDigitos("abc", 8), null);
});

test("anúncio recusa preço ou estoque apagados", () => {
    exigirPrecoEEstoque([{ valor_venda_anuncio_item: "10.50", quantidade_anuncio_item: 0 }]);
    for (const [preco, quantidade] of [[null, 1], [10, null], [10, 1.5], ["x", 1], [-1, 1]]) {
        assert.throws(() => exigirPrecoEEstoque([{ valor_venda_anuncio_item: preco, quantidade_anuncio_item: quantidade }]));
    }
});

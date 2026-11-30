// npx tsx --test src/utils/mercadoLivre.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import axios from "axios";
import { db } from "./banco.js";
import { AnuncioML, buscarAnunciosEmLoteMercadoLivre, buscarFreteVendedorMercadoLivre, buscarPrecoPadraoMercadoLivre, emitirNotaFiscalMercadoLivre } from "./mercadoLivre.js";

test.after(() => db.end());

const anuncio = (price?: number) => ({ id: "MLB1", price }) as AnuncioML;

test("lote usa /items/bulk, com prefixo body., e descarta o que não veio 200", async (t) => {
    const get = t.mock.method(axios, "get", async () => ({
        data: [{ id: "MLB1", status_code: 200, body: { id: "MLB1" } }, { id: "MLB2", status_code: 404, body: {} }],
    }));
    const lidos = await buscarAnunciosEmLoteMercadoLivre("t", ["MLB1", "MLB2"]);
    assert.deepEqual(lidos.map((a) => a.id), ["MLB1"]);
    const [url, opcoes] = get.mock.calls[0]!.arguments as unknown as [string, { params: { attributes: string } }];
    assert.match(url, /\/items\/bulk$/);
    assert.ok(opcoes.params.attributes.split(",").every((c) => ["id", "status_code"].includes(c) || c.startsWith("body.")));
});

test("preço vem do standard, não da promoção; sem ele usa o do item; sem nenhum falha", async (t) => {
    const prices = [{ type: "promotion", amount: 80 }, { type: "standard", amount: 100, conditions: { context_restrictions: [] } }];
    const get = t.mock.method(axios, "get", async () => ({ data: { prices } }));
    assert.equal(await buscarPrecoPadraoMercadoLivre("t", anuncio(undefined)), 100);
    get.mock.mockImplementation(async () => ({ data: { prices: [] } }) as never);
    assert.equal(await buscarPrecoPadraoMercadoLivre("t", anuncio(90)), 90);
    await assert.rejects(buscarPrecoPadraoMercadoLivre("t", anuncio(undefined)));
});

test("frete: medidas inteiras, peso em gramas, logística da conta; list_cost 0 vira null", async (t) => {
    let custo = 12.95;
    const get = t.mock.method(axios, "get", async (url: string) => ({
        data: url.endsWith("/shipping_preferences")
            ? { logistics: [{ mode: "me2", types: [{ type: "drop_off" }, { type: "xd_drop_off", default: true }] }] }
            : { coverage: { all_country: { list_cost: custo } } },
    }));
    const dados = { preco: 79, listingTypeId: "gold_special", altura: 2.5, largura: 20, comprimento: 30, peso: 760.5 };
    assert.equal(await buscarFreteVendedorMercadoLivre("t", 1, dados), 12.95);
    const { params } = get.mock.calls[1]!.arguments[1 as never] as { params: Record<string, unknown> };
    assert.equal(params.dimensions, "3x20x30,761");
    assert.equal(params.logistic_type, "xd_drop_off");
    custo = 0;
    assert.equal(await buscarFreteVendedorMercadoLivre("t", 1, { ...dados, preco: 50 }), null);
});

test("emitir nota manda todos os pedidos ao Faturador", async (t) => {
    const post = t.mock.method(axios, "post", async () => ({ data: {} }));
    await emitirNotaFiscalMercadoLivre("t", 9, [1, 2]);
    assert.match(String(post.mock.calls[0]!.arguments[0 as never]), /\/users\/9\/invoices\/orders$/);
    assert.deepEqual(post.mock.calls[0]!.arguments[1 as never], { orders: [1, 2] });
});

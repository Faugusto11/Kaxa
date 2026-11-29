// npx tsx --test src/utils/mercadoLivre.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import axios from "axios";
import { db } from "./banco.js";
import { AnuncioML, buscarAnunciosEmLoteMercadoLivre, buscarPrecoPadraoMercadoLivre } from "./mercadoLivre.js";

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

// npx tsx --test src/services/vendas.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../utils/banco.js";
import { podeEmitirNota } from "./vendas.js";

test.after(() => db.end());

test("só emite nota de pedido pago, sem nota, não cancelado e fora do Full", () => {
    const pago = { status: "paid" };
    const envio = { status: "ready_to_ship", logistic: { type: "xd_drop_off" } };
    assert.equal(podeEmitirNota(null, pago, envio), true);
    assert.equal(podeEmitirNota(null, pago, null), true);
    assert.equal(podeEmitirNota({ status: "rejected" }, pago, envio), false);
    assert.equal(podeEmitirNota(null, { status: "cancelled" }, envio), false);
    assert.equal(podeEmitirNota(null, pago, { ...envio, status: "delivered" }), true);
    assert.equal(podeEmitirNota(null, pago, { ...envio, status: "cancelled" }), false);
    assert.equal(podeEmitirNota(null, pago, { ...envio, status: "pending" }), false);
    assert.equal(podeEmitirNota(null, pago, { status: "pending", logistic: { type: "fulfillment" } }), false);
});

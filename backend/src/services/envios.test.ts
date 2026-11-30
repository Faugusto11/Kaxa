// npx tsx --test src/services/envios.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../utils/banco.js";
import { diaLiberacaoEnvio, envioParaDespachar, situacaoDoEnvio } from "./envios.js";

test.after(() => db.end());

const agora = new Date("2026-11-30T23:30:00-03:00");
const envio = (status: string, substatus: string | null = null, type = "xd_drop_off") => ({ status, substatus, logistic: { type } });

test("agrupa pelo prazo de despacho, no dia de São Paulo", () => {
    const retido = { ...envio("pending", "buffered"), lead_time: { buffering: { date: "2026-12-01T00:00:00.000Z" } } };
    assert.equal(situacaoDoEnvio(retido, "2026-12-01T23:59:59-03:00", agora), "proximos");
    assert.equal(situacaoDoEnvio(retido, null, agora), "proximos");
    assert.equal(diaLiberacaoEnvio(retido), "2026-12-01");
    const pronto = envio("ready_to_ship", "ready_to_print");
    assert.equal(situacaoDoEnvio(pronto, "2026-11-30T23:59:59-03:00", agora), "hoje");
    assert.equal(situacaoDoEnvio(pronto, "2026-11-28T23:59:59-03:00", agora), "hoje");
    assert.equal(situacaoDoEnvio(pronto, "2026-12-01T23:59:59-03:00", agora), "proximos");
    assert.equal(situacaoDoEnvio(pronto, null, agora), "hoje");
});

test("fora da mão do vendedor é trânsito; encerrado é finalizada", () => {
    assert.equal(situacaoDoEnvio(envio("ready_to_ship", "dropped_off"), "2026-11-30T23:59:59-03:00", agora), "transito");
    assert.equal(situacaoDoEnvio(envio("ready_to_ship", null, "fulfillment"), null, agora), "transito");
    assert.equal(situacaoDoEnvio(envio("shipped"), null, agora), "transito");
    for (const s of ["delivered", "not_delivered", "cancelled"]) assert.equal(situacaoDoEnvio(envio(s), null, agora), "finalizada");
    assert.equal(envioParaDespachar(envio("ready_to_ship", "ready_to_print")), true);
    assert.equal(envioParaDespachar(envio("pending", "buffered")), false);
});

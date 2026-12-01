// npx tsx --test src/services/alertas.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../utils/banco.js";
import { periodosDasJanelas } from "./alertas.js";

test.after(() => db.end());

test("mês é o do calendário, não os últimos 30 dias", () => {
    const p = periodosDasJanelas(new Date(2026, 11, 1, 10));
    assert.deepEqual(p.dia, { data_de: "2026-12-01", data_ate: "2026-12-01" });
    assert.deepEqual(p.ontem, { data_de: "2026-11-30", data_ate: "2026-11-30" });
    assert.deepEqual(p.mes, { data_de: "2026-12-01", data_ate: "2026-12-01" });
    assert.deepEqual(p.mes_anterior, { data_de: "2026-11-01", data_ate: "2026-11-30" });
    assert.deepEqual(p.ano, { data_de: "2026-01-01", data_ate: "2026-12-01" });
});

test("virada de ano e fevereiro", () => {
    assert.deepEqual(periodosDasJanelas(new Date(2027, 0, 1)).mes_anterior, { data_de: "2026-12-01", data_ate: "2026-12-31" });
    assert.deepEqual(periodosDasJanelas(new Date(2028, 2, 31)).mes_anterior, { data_de: "2028-02-01", data_ate: "2028-02-29" });
});

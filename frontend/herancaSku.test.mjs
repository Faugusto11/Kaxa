// node --test herancaSku.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { acharPorSku, herdar } from "./src/lib/herancaSku.ts";

test("acha o SKU inteiro, sem diferenciar maiúsculas nem espaço", () => {
  const produtos = [{ sku_produto: "CAM-1" }, { sku_produto: "CAM-12" }];
  assert.equal(acharPorSku(produtos, " cam-12 "), produtos[1]);
  assert.equal(acharPorSku(produtos, "CAM"), undefined);
  assert.equal(acharPorSku(produtos, " "), undefined);
});

test("preenche o vazio, mantém o digitado e troca o herdado", () => {
  assert.equal(herdar("", "", undefined, "A"), "A");
  assert.equal(herdar("digitado", "", "A", "B"), "digitado");
  assert.equal(herdar("A", "", "A", "B"), "B");
  assert.equal(herdar("A", "", "A", undefined), "");
  assert.equal(herdar(null, null, undefined, 0), 0);
});

// node --test numeros.test.mjs  (Node 22.18+)
import assert from "node:assert/strict";
import { test } from "node:test";
import { filtrarAtributo, lerNumero, soDecimal, soDigitos } from "./src/lib/numeros.ts";

test("inteiro e código só aceitam dígitos", () => {
  assert.equal(soDigitos("1a2-3e"), "123");
  assert.equal(soDigitos("3304.99.90", 8), "33049990");
});

test("decimal aceita um separador só e nunca letra", () => {
  assert.equal(soDecimal("12abc,5"), "12,5");
  assert.equal(soDecimal("12,"), "12,");
  assert.equal(soDecimal("12,5."), "12,5");
  assert.equal(soDecimal("1.5,"), "1.5");
  assert.equal(soDecimal("-1e5"), "15");
  assert.equal(soDecimal("R$ 1.234,56"), "1234,56");
  assert.equal(soDecimal("10,999"), "10,99");
});

test("campo vazio não vira zero", () => {
  assert.ok(Number.isNaN(lerNumero("")));
  assert.ok(Number.isNaN(lerNumero(",")));
  assert.equal(lerNumero("0"), 0);
  assert.equal(lerNumero("12,5"), 12.5);
});

test("atributo com unidade só aceita número; o de texto fica livre", () => {
  assert.equal(filtrarAtributo({ nome_unidade: "mL", value_type_ml: null }, "100 mL"), "100");
  assert.equal(filtrarAtributo({ nome_unidade: null, value_type_ml: "string" }, "Azul 2"), "Azul 2");
});

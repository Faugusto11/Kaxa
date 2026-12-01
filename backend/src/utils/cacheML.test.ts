// npx tsx --test src/utils/cacheML.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { comCacheML, esquecerCacheML } from "./cacheML.js";

const contador = () => {
  let chamadas = 0;
  return { buscar: async () => ({ n: ++chamadas }), total: () => chamadas };
};

test("repete a resposta até vencer, dividindo chamadas simultâneas", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const { buscar, total } = contador();
  const ler = () => comCacheML("t1", "a:1", 1000, buscar);
  await Promise.all([ler(), ler()]);
  assert.equal(total(), 1);
  t.mock.timers.tick(1000);
  assert.equal((await ler()).n, 2);
});

test("outra conta não vê a resposta, e alterar o que veio não estraga o guardado", async () => {
  const { buscar, total } = contador();
  const primeira = await comCacheML("t1", "b:1", 1000, buscar);
  primeira.n = 99;
  assert.equal((await comCacheML("t1", "b:1", 1000, buscar)).n, 1);
  await comCacheML("t2", "b:1", 1000, buscar);
  assert.equal(total(), 2);
});

test("erro não fica guardado", async () => {
  await assert.rejects(comCacheML("t1", "c:1", 1000, async () => Promise.reject(new Error("falhou"))));
  assert.equal(await comCacheML("t1", "c:1", 1000, async () => 7), 7);
});

test("esquecer vale também para a consulta em andamento", async () => {
  const { buscar, total } = contador();
  const emAndamento = comCacheML("t1", "d:1", 1000, buscar);
  esquecerCacheML("d:");
  await Promise.all([emAndamento, comCacheML("t1", "d:1", 1000, buscar)]);
  assert.equal(total(), 2);
});

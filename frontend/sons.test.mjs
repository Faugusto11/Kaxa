// node --test sons.test.mjs  (Node 22.18+)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SONS } from "./src/lib/sons.ts";

const ler = (arquivo) => readFileSync(new URL(arquivo, import.meta.url), "utf8");

test("todo tipo de notificação que o backend cria tem som próprio", () => {
  const ml = ler("../backend/src/services/integracoesMercadoLivre.ts");
  const alertas = ler("../backend/src/services/alertas.ts");
  const status = ml.match(/ROTULO_STATUS_NOTIFICADO[^{]*\{([^}]*)\}/)[1];
  const tipos = [
    ...[...ml.matchAll(/\btipo: "(\w+)"/g)].map((m) => m[1]),
    ...[...status.matchAll(/^\s*(\w+):/gm)].map((m) => `anuncio_${m[1]}`),
    ...[...alertas.matchAll(/"(alerta_\w+)"/g)].map((m) => m[1]),
  ];
  assert.equal(new Set(tipos).size, 13);
  for (const tipo of tipos) assert.ok(SONS[tipo], `sem som: ${tipo}`);
});

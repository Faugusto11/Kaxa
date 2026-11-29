// node --test extensaoClaude.test.mjs  (Node 22.18+; usa o unzip do sistema para conferir o pacote)
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { manifestoDoSite, trocarArquivoDoZip } from "./src/lib/extensaoClaude.ts";

const original = new URL("./public/kaxa.mcpb", import.meta.url).pathname;
const ler = (zip, arquivo) => execFileSync("unzip", ["-p", zip, arquivo]);

test("a extensão baixada leva o endereço do site e o resto do pacote fica igual", async () => {
  const novo = join(mkdtempSync(join(tmpdir(), "kaxa-")), "k.mcpb");
  writeFileSync(novo, await trocarArquivoDoZip(new Uint8Array(readFileSync(original)), "manifest.json", (t) => manifestoDoSite(t, "https://loja.exemplo.com.br")));
  execFileSync("unzip", ["-t", novo]);
  const manifesto = JSON.parse(ler(novo, "manifest.json"));
  assert.equal(manifesto.user_config.url.default, "https://loja.exemplo.com.br");
  assert.equal(manifesto.name, "kaxa-loja-exemplo-com-br");
  for (const arquivo of ["server/index.js", "server/prompts.json", "icon.png"]) assert.deepEqual(ler(novo, arquivo), ler(original, arquivo));
});

test("o pacote público não traz domínio de ninguém", () => {
  for (const arquivo of ["manifest.json", "server/index.js"]) assert.doesNotMatch(ler(original, arquivo).toString(), /modamym/);
});

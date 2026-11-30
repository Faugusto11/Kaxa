// npx tsx --test src/app.test.ts
import assert from "node:assert/strict";
import { once } from "node:events";
import { AddressInfo } from "node:net";
import { test } from "node:test";
import createApp from "./app.js";
import { db } from "./utils/banco.js";

const servidor = createApp().listen(0, "127.0.0.1");
test.before(() => servidor.listening || once(servidor, "listening"));
test.after(async () => {
    servidor.close();
    await db.end();
});

const pedir = async (caminho: string, body?: string) => {
    const { port } = servidor.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}${caminho}`, {
        method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json" },
        body,
    });
    return { status: res.status, texto: await res.text() };
};

const casos: [string, number, string, string?][] = [
    ["JSON malformado", 400, "/api/integracao/v1/produtos", '{"sku_produto":'],
    ["corpo grande demais", 413, "/api/integracao/v1/produtos", JSON.stringify({ a: "x".repeat(150_000) })],
    ["endereço mal codificado", 400, "/api/integracoes/mercado-livre/eventos/%E0%A4%A", "{}"],
];

for (const [nome, status, caminho, body] of casos) {
    test(`${nome}: erro em JSON, sem detalhe interno`, async () => {
        const res = await pedir(caminho, body);
        assert.equal(res.status, status);
        assert.equal(JSON.parse(res.texto).codigo, "REQUISICAO_INVALIDA");
        assert.doesNotMatch(res.texto, /node_modules|SyntaxError|\bat .+:\d+/);
    });
}

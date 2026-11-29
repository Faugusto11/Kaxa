// npx tsx --test src/openapi/integracaoV1.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DOMINIOS_INTEGRACAO, EscopoTokenIntegracao, NivelAcessoIntegracao } from "../models/tokensIntegracao.js";
import { db } from "../utils/banco.js";
import { ESCOPOS_OPERACOES } from "./escoposIntegracaoV1.js";
import { openapiDoToken, openapiIntegracaoV1 } from "./integracaoV1.js";

test.after(() => db.end());

const token = (nivel: NivelAcessoIntegracao, ajustes: Partial<EscopoTokenIntegracao> = {}) => ({
    id: 1,
    nome: "teste",
    escopo: { ...Object.fromEntries(DOMINIOS_INTEGRACAO.map((d) => [d, nivel])), ...ajustes } as EscopoTokenIntegracao,
});
const operacoes = (spec: { paths: object }) =>
    Object.entries(spec.paths).flatMap(([caminho, metodos]) =>
        Object.entries(metodos as Record<string, { operationId: string }>).map(([metodo, op]) => ({ caminho, metodo, id: op.operationId })),
    );

test("documento, escopos e rotas descrevem as mesmas operações", () => {
    const todas = operacoes(openapiIntegracaoV1);
    assert.deepEqual(todas.map((o) => o.id).sort(), Object.keys(ESCOPOS_OPERACOES).sort());

    const fonte = readFileSync(new URL("../routes/integracaoExterna.ts", import.meta.url), "utf8");
    const rotas = [...fonte.matchAll(/route\.(get|post|put|patch|delete)\("([^"]+)", exigirOperacao\("(\w+)"\)/g)].map(
        ([, metodo, caminho, id]) => `${metodo} ${caminho!.replace(/:(\w+)/g, "{$1}")} ${id}`,
    );
    assert.deepEqual(rotas.sort(), todas.filter((o) => o.id !== "descreverToken").map((o) => `${o.metodo} ${o.caminho} ${o.id}`).sort());
    // Toda rota declarada passa por exigirOperacao, menos a spec e a descrição do token.
    assert.equal([...fonte.matchAll(/route\.(get|post|put|patch|delete)\(/g)].length, rotas.length + 2);
});

test("token de leitura não vê nada que escreve; sem área, só se descreve", () => {
    assert.ok(operacoes(openapiDoToken(token("leitura"))).every((o) => o.metodo === "get"));
    assert.deepEqual(operacoes(openapiDoToken(token("nenhum"))).map((o) => o.id), ["descreverToken"]);
    assert.equal(operacoes(openapiDoToken(token("escrita"))).length, Object.keys(ESCOPOS_OPERACOES).length);
});

test("campo de outra área some do corpo sem escrita nela", () => {
    const campos = (t: ReturnType<typeof token>) => JSON.stringify(openapiDoToken(t).paths["/produtos/{id}"]);
    const semEstoque = campos(token("escrita", { estoque: "leitura" }));
    assert.ok(!semEstoque.includes("quantidade_produto") && semEstoque.includes("custo_produto"));
    assert.ok(!campos(token("escrita")).includes("x-exige-escrita"));
});

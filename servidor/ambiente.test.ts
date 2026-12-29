import { expect, test } from "vitest";
import { lerAmbiente } from "./ambiente";

test("fora de produção, tudo tem padrão", () => {
  expect(lerAmbiente({})).toEqual({ porta: 3000, chave: "dev", pastaDeDados: "./dados", producao: false });
});

test("lê porta, chave e pasta das variáveis", () => {
  expect(
    lerAmbiente({ NODE_ENV: "production", PORT: "10000", CHAVE_DA_FESTA: "abc123", PASTA_DE_DADOS: "/var/data" }),
  ).toEqual({ porta: 10000, chave: "abc123", pastaDeDados: "/var/data", producao: true });
});

test.each([undefined, "", "   ", "dev"])("em produção, chave ausente ou fraca (%j) é erro claro", (chave) => {
  expect(() => lerAmbiente({ NODE_ENV: "production", CHAVE_DA_FESTA: chave })).toThrow(/CHAVE_DA_FESTA/);
});

test("porta que não é número é erro claro", () => {
  expect(() => lerAmbiente({ PORT: "abc" })).toThrow(/PORT/);
});

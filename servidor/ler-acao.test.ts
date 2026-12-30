import { expect, test } from "vitest";
import { lerAcao } from "./ler-acao";

test("ações do quiz sem dados", () => {
  for (const tipo of ["quizComecar", "quizRevelar", "quizAvancar", "quizEncerrar"]) {
    expect(lerAcao({ tipo, sobra: 1 })).toEqual({ tipo });
  }
});

test("resposta do quiz: um texto de até 80 letras", () => {
  expect(lerAcao({ tipo: "quizResponder", resposta: "Março" })).toEqual({ tipo: "quizResponder", resposta: "Março" });
  expect(lerAcao({ tipo: "quizResponder", resposta: "  com espaço  " })).toEqual({
    tipo: "quizResponder",
    resposta: "com espaço",
  });
  expect(lerAcao({ tipo: "quizResponder" })).toBeNull();
  expect(lerAcao({ tipo: "quizResponder", resposta: 3 })).toBeNull();
  expect(lerAcao({ tipo: "quizResponder", resposta: "   " })).toBeNull();
  expect(lerAcao({ tipo: "quizResponder", resposta: "a".repeat(81) })).toBeNull();
});

test("validar resposta do quiz: de quem é e se vale", () => {
  expect(lerAcao({ tipo: "quizValidar", pessoa: "beto", vale: true, sobra: 1 })).toEqual({
    tipo: "quizValidar",
    pessoa: "beto",
    vale: true,
  });
  expect(lerAcao({ tipo: "quizValidar", pessoa: "beto", vale: false })).toEqual({
    tipo: "quizValidar",
    pessoa: "beto",
    vale: false,
  });
  expect(lerAcao({ tipo: "quizValidar", pessoa: "beto" })).toBeNull();
  expect(lerAcao({ tipo: "quizValidar", pessoa: 3, vale: true })).toBeNull();
  expect(lerAcao({ tipo: "quizValidar", pessoa: "", vale: true })).toBeNull();
  expect(lerAcao({ tipo: "quizValidar", pessoa: "beto", vale: "sim" })).toBeNull();
});

test("resoluções: ações sem dados", () => {
  for (const tipo of ["resolucoesComecar", "resolucoesDistribuir", "resolucoesRevelar", "resolucoesAvancar", "resolucoesEncerrar"]) {
    expect(lerAcao({ tipo, sobra: 1 })).toEqual({ tipo });
  }
});

test("resoluções: escrever leva uma lista curta de textos", () => {
  expect(lerAcao({ tipo: "resolucoesEscrever", textos: ["a", "b", "c"] })).toEqual({
    tipo: "resolucoesEscrever",
    textos: ["a", "b", "c"],
  });
  expect(lerAcao({ tipo: "resolucoesEscrever" })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesEscrever", textos: "abc" })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesEscrever", textos: ["a", 2, "c"] })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesEscrever", textos: Array(11).fill("a") })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesEscrever", textos: ["a", "b", "x".repeat(500)] })).toBeNull();
});

test("resoluções: palpitar leva um palpite (id de pessoa) por número de carta", () => {
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: { 0: "beto", 12: "caio" } })).toEqual({
    tipo: "resolucoesPalpitar",
    palpites: { "0": "beto", "12": "caio" },
  });
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: {} })).toEqual({ tipo: "resolucoesPalpitar", palpites: {} });
  expect(lerAcao({ tipo: "resolucoesPalpitar" })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: ["beto"] })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: { abc: "beto" } })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: { 0: 3 } })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: { 0: "" } })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i, "beto"])) })).toBeNull();
});

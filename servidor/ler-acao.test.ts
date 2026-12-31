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
  for (const tipo of ["resolucoesComecar", "resolucoesLiberar", "resolucoesAvancar", "resolucoesEncerrar"]) {
    expect(lerAcao({ tipo })).toEqual({ tipo });
  }
  // As ações da versão antiga não existem mais.
  for (const tipo of ["resolucoesDistribuir", "resolucoesRevelar"]) expect(lerAcao({ tipo })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesPalpitar", palpites: {} })).toBeNull();
});

test("resoluções: escrever leva as resoluções, os desejos e a palavra", () => {
  const certo = { tipo: "resolucoesEscrever", resolucoes: ["a", " b ", "c"], desejos: ["d", "e", "f"], palavra: " paz " };
  expect(lerAcao(certo)).toEqual({
    tipo: "resolucoesEscrever",
    resolucoes: ["a", "b", "c"],
    desejos: ["d", "e", "f"],
    palavra: "paz",
  });
  expect(lerAcao({ ...certo, extra: 1 })).toEqual(lerAcao(certo));
  expect(lerAcao({ tipo: "resolucoesEscrever" })).toBeNull();
  expect(lerAcao({ ...certo, resolucoes: "abc" })).toBeNull();
  expect(lerAcao({ ...certo, desejos: ["a", 2, "c"] })).toBeNull();
  expect(lerAcao({ ...certo, desejos: Array(11).fill("a") })).toBeNull();
  expect(lerAcao({ ...certo, resolucoes: ["a", "b", "x".repeat(500)] })).toBeNull();
  expect(lerAcao({ ...certo, palavra: 3 })).toBeNull();
  expect(lerAcao({ ...certo, palavra: "x".repeat(200) })).toBeNull();
  expect(lerAcao({ ...certo, palavra: undefined })).toBeNull();
});

test("resoluções: votar leva em quem (id de pessoa)", () => {
  expect(lerAcao({ tipo: "resolucoesVotar", em: "beto" })).toEqual({ tipo: "resolucoesVotar", em: "beto" });
  expect(lerAcao({ tipo: "resolucoesVotar" })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesVotar", em: "" })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesVotar", em: 3 })).toBeNull();
  expect(lerAcao({ tipo: "resolucoesVotar", em: "x".repeat(65) })).toBeNull();
});

test("entrar: só a pessoa conta; um pedido para assumir o lugar de outro aparelho é ignorado", () => {
  expect(lerAcao({ tipo: "entrar", pessoa: "ana" })).toEqual({ tipo: "entrar", pessoa: "ana" });
  expect(lerAcao({ tipo: "entrar", pessoa: "ana", assumir: true })).toEqual({ tipo: "entrar", pessoa: "ana" });
  expect(lerAcao({ tipo: "entrar", pessoa: "ana", assumir: "sim" })).toEqual({ tipo: "entrar", pessoa: "ana" });
});

test("liberar o lugar: de quem é", () => {
  expect(lerAcao({ tipo: "liberarLugar", pessoa: "beto", sobra: 1 })).toEqual({ tipo: "liberarLugar", pessoa: "beto" });
  expect(lerAcao({ tipo: "liberarLugar" })).toBeNull();
  expect(lerAcao({ tipo: "liberarLugar", pessoa: 7 })).toBeNull();
  expect(lerAcao({ tipo: "liberarLugar", pessoa: "a".repeat(65) })).toBeNull();
});

test("ações do leilão: as sem dados e o lance em reais inteiros", () => {
  for (const tipo of ["leilaoComecar", "leilaoRevelar", "leilaoAvancar", "leilaoEncerrar"]) {
    expect(lerAcao({ tipo, sobra: 1 })).toEqual({ tipo });
  }
  expect(lerAcao({ tipo: "leilaoLance", valor: 250, sobra: 1 })).toEqual({ tipo: "leilaoLance", valor: 250 });
  expect(lerAcao({ tipo: "leilaoLance", valor: 0 })).toEqual({ tipo: "leilaoLance", valor: 0 });
  expect(lerAcao({ tipo: "leilaoLance" })).toBeNull();
  expect(lerAcao({ tipo: "leilaoLance", valor: "250" })).toBeNull();
  expect(lerAcao({ tipo: "leilaoLance", valor: 10.5 })).toBeNull();
  expect(lerAcao({ tipo: "leilaoLance", valor: -1 })).toBeNull();
  expect(lerAcao({ tipo: "leilaoLance", valor: 1_000_001 })).toBeNull();
});

test("ok, entendi: só de uma brincadeira que existe", () => {
  for (const brincadeira of ["retrospectiva", "resolucoes", "leilao"]) {
    expect(lerAcao({ tipo: "entendi", brincadeira, sobra: 1 })).toEqual({ tipo: "entendi", brincadeira });
  }
  for (const brincadeira of ["cinema", "", 3, null, undefined, ["leilao"]]) {
    expect(lerAcao({ tipo: "entendi", brincadeira })).toBeNull();
  }
});

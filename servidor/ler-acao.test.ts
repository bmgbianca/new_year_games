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

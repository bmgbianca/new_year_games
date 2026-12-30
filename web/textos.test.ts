import { expect, test } from "vitest";
import { comArtigo, comArtigoNoInicio, deFulano, quemGanhou, souFulano } from "./textos";

test("o botão de confirmação leva o artigo de cada pessoa", () => {
  expect(souFulano({ nome: "Denise", artigo: "a" })).toBe("Sou a Denise!");
  expect(souFulano({ nome: "Sérgio", artigo: "o" })).toBe("Sou o Sérgio!");
});

test("nome com artigo", () => {
  expect(comArtigo({ nome: "Bianca", artigo: "a" })).toBe("a Bianca");
  expect(comArtigo({ nome: "Lucas", artigo: "o" })).toBe("o Lucas");
});

test("\"de\" + artigo vira \"da\" ou \"do\"", () => {
  expect(deFulano({ nome: "Denise", artigo: "a" })).toBe("da Denise");
  expect(deFulano({ nome: "Pedro", artigo: "o" })).toBe("do Pedro");
});

test("no começo da frase o artigo vai em maiúscula", () => {
  expect(comArtigoNoInicio({ nome: "Talita", artigo: "a" })).toBe("A Talita");
  expect(comArtigoNoInicio({ nome: "Giovanni", artigo: "o" })).toBe("O Giovanni");
});

test("quem ganhou uma brincadeira, para o painel", () => {
  const bianca = { nome: "Bianca", artigo: "a" } as const;
  const lucas = { nome: "Lucas", artigo: "o" } as const;
  const talita = { nome: "Talita", artigo: "a" } as const;
  expect(quemGanhou([lucas])).toBe("O Lucas ganhou!");
  expect(quemGanhou([bianca, lucas])).toBe("Empate: a Bianca e o Lucas");
  expect(quemGanhou([bianca, lucas, talita])).toBe("Empate: a Bianca, o Lucas e a Talita");
  expect(quemGanhou([])).toBe("Terminou sem vencedor");
});

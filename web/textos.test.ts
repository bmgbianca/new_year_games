import { expect, test } from "vitest";
import { comArtigo, comArtigoNoInicio, deFulano, emCartas, emPontos, faltamCartas, pontosDaCarta, quemGanhou, reais, souFulano } from "./textos";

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

test("dinheiro do leilão, com ponto de milhar", () => {
  expect(reais(0)).toBe("R$ 0");
  expect(reais(850)).toBe("R$ 850");
  expect(reais(1000)).toBe("R$ 1.000");
  expect(reais(1234567)).toBe("R$ 1.234.567");
});

test("pontos de uma carta levam sinal; o total só leva sinal se for negativo", () => {
  expect(pontosDaCarta(50)).toBe("+50 pontos");
  expect(pontosDaCarta(-25)).toBe("−25 pontos");
  expect(emPontos(175)).toBe("175 pontos");
  expect(emPontos(1)).toBe("1 ponto");
  expect(emPontos(0)).toBe("0 pontos");
  expect(emPontos(-50)).toBe("−50 pontos");
});

test("quantas cartas alguém tem", () => {
  expect(emCartas(0)).toBe("0 cartas");
  expect(emCartas(1)).toBe("1 carta");
  expect(emCartas(4)).toBe("4 cartas");
});

test("quantas cartas ainda faltam sair depois da que está na mesa", () => {
  expect(faltamCartas(1, 12)).toBe("faltam 11");
  expect(faltamCartas(10, 12)).toBe("faltam 2");
  expect(faltamCartas(11, 12)).toBe("falta 1");
  expect(faltamCartas(12, 12)).toBe("é a última");
});

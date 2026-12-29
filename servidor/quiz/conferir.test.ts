import { expect, test } from "vitest";
import { acertou, normalizar } from "./conferir";
import type { Pergunta } from "./perguntas";

const base = { texto: "?", imagem: null, opcoes: null };
const filme: Pergunta = { ...base, tipo: "texto", respostas: ["Uma Batalha Após a Outra"] };
const mes: Pergunta = { ...base, tipo: "mes", respostas: ["3"] };
const escolha: Pergunta = { ...base, tipo: "opcoes", opcoes: ["Ana", "Beto"], respostas: ["Beto"] };

test("normalizar tira acento, maiúscula, pontuação e espaço sobrando", () =>
  expect(normalizar("  Uma  Batalha, Após a OUTRA! ")).toBe("uma batalha apos a outra"));

test("resposta digitada: maiúsculas, acentos e pontuação não importam", () => {
  expect(acertou(filme, "uma batalha apos a outra")).toBe(true);
  expect(acertou(filme, "UMA BATALHA APÓS A OUTRA.")).toBe(true);
});

test("resposta digitada: o artigo do começo é opcional", () => {
  expect(acertou(filme, "Batalha após a outra")).toBe(true);
  expect(acertou({ ...filme, respostas: ["Brasil"] }, "o Brasil")).toBe(true);
});

test("resposta digitada: um errinho de digitação passa, uma resposta diferente não", () => {
  expect(acertou(filme, "Uma batalha apos a outrs")).toBe(true);
  expect(acertou(filme, "Uma batalha")).toBe(false);
  expect(acertou(filme, "")).toBe(false);
  // palavra curta não tem margem: "Ana" não é "Ada"
  expect(acertou({ ...filme, respostas: ["Ana"] }, "Ada")).toBe(false);
});

test("resposta com número precisa ser exata", () => {
  const ano: Pergunta = { ...filme, respostas: ["Copa de 2026"] };
  expect(acertou(ano, "copa de 2026")).toBe(true);
  expect(acertou(ano, "copa de 2025")).toBe(false);
});

test("qualquer uma das formas certas vale", () =>
  expect(acertou({ ...filme, respostas: ["Lula", "Luiz Inácio Lula da Silva"] }, "lula")).toBe(true));

test("mês: só o número certo", () => {
  expect(acertou(mes, "3")).toBe(true);
  expect(acertou(mes, "4")).toBe(false);
  expect(acertou(mes, "março")).toBe(false);
});

test("opções: só a opção certa", () => {
  expect(acertou(escolha, "Beto")).toBe(true);
  expect(acertou(escolha, "Ana")).toBe(false);
});

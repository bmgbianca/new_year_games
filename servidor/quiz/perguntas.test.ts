import { expect, test } from "vitest";
import { lerPerguntas } from "./perguntas";

const mes = { type: "month", question: "Em que mês foi a festa?", answer: "Janeiro", image: "festa.jpg" };
const digitada = { type: "typed answer", question: "Qual filme ganhou?", answer: "Uma Batalha Após a Outra" };
const opcoes = {
  type: "multiple choice",
  question: "Quem assumiu?",
  answer: "Beto",
  options: ["Ana", "Beto", "Caio"],
  image: "https://exemplo.com/foto.jpg",
};

test("lê os três tipos do arquivo da Bianca", () => {
  const { perguntas, problemas } = lerPerguntas({ quiz: [mes, digitada, opcoes] });
  expect(problemas).toEqual([]);
  expect(perguntas).toEqual([
    { tipo: "mes", texto: "Em que mês foi a festa?", imagem: "/quiz-imagens/festa.jpg", opcoes: null, respostas: ["1"] },
    { tipo: "texto", texto: "Qual filme ganhou?", imagem: null, opcoes: null, respostas: ["Uma Batalha Após a Outra"] },
    {
      tipo: "opcoes",
      texto: "Quem assumiu?",
      imagem: "https://exemplo.com/foto.jpg",
      opcoes: ["Ana", "Beto", "Caio"],
      respostas: ["Beto"],
    },
  ]);
});

test("o mês pode vir por nome (com ou sem acento, maiúscula ou não) ou por número", () => {
  const de = (answer: unknown) => lerPerguntas({ quiz: [{ ...mes, answer }] }).perguntas[0]?.respostas;
  expect(de("março")).toEqual(["3"]);
  expect(de("MARCO")).toEqual(["3"]);
  expect(de(" Dezembro ")).toEqual(["12"]);
  expect(de(7)).toEqual(["7"]);
  expect(de("07")).toEqual(["7"]);
});

test("mês que não existe: a pergunta fica de fora e o problema é contado", () => {
  const { perguntas, problemas } = lerPerguntas({ quiz: [{ ...mes, answer: "Marçoo" }, digitada] });
  expect(perguntas).toHaveLength(1);
  expect(problemas.join(" ")).toMatch(/Pergunta 1.*mês/);
});

test("a resposta digitada aceita várias formas certas", () => {
  const { perguntas } = lerPerguntas({ quiz: [{ ...digitada, answer: ["Lula", "Luiz Inácio Lula da Silva"] }] });
  expect(perguntas[0]?.respostas).toEqual(["Lula", "Luiz Inácio Lula da Silva"]);
});

test("múltipla escolha: a resposta precisa ser uma das opções", () => {
  const fora = lerPerguntas({ quiz: [{ ...opcoes, answer: "Duda" }] });
  expect(fora.perguntas).toEqual([]);
  expect(fora.problemas.join(" ")).toMatch(/opções/);
  // diferença só de maiúscula ou acento não derruba a pergunta: vale o texto da opção
  expect(lerPerguntas({ quiz: [{ ...opcoes, answer: "beto " }] }).perguntas[0]?.respostas).toEqual(["Beto"]);
  expect(lerPerguntas({ quiz: [{ ...opcoes, options: ["Beto"] }] }).perguntas).toEqual([]);
  expect(lerPerguntas({ quiz: [{ ...opcoes, options: undefined }] }).perguntas).toEqual([]);
});

test("tipo desconhecido, pergunta vazia ou sem resposta ficam de fora", () => {
  const { perguntas, problemas } = lerPerguntas({
    quiz: [{ ...mes, type: "essay" }, { ...digitada, question: " " }, { ...digitada, answer: "" }, "texto solto"],
  });
  expect(perguntas).toEqual([]);
  expect(problemas).toHaveLength(4);
});

test("o tipo não liga para maiúsculas nem espaços", () =>
  expect(lerPerguntas({ quiz: [{ ...digitada, type: " Typed Answer " }] }).perguntas[0]?.tipo).toBe("texto"));

test("imagem com nome fora do padrão: a pergunta vale, sem imagem, e o problema é contado", () => {
  const { perguntas, problemas } = lerPerguntas({ quiz: [{ ...mes, image: "../Foto Final.JPG" }] });
  expect(perguntas[0]?.imagem).toBeNull();
  expect(problemas.join(" ")).toMatch(/imagem/);
});

test("arquivo vazio ou com outro formato não tem pergunta nenhuma", () => {
  expect(lerPerguntas(null).perguntas).toEqual([]);
  expect(lerPerguntas({ quiz: "nada" }).perguntas).toEqual([]);
  expect(lerPerguntas([mes]).problemas).not.toEqual([]);
});

test("a imagem pode vir com o caminho da pasta na frente: vale o arquivo de quiz/imagens", () => {
  const caminhos = ["quiz/imagens/copa.webp", "/quiz/imagens/copa.webp", "imagens/copa.webp", "./quiz/imagens/copa.webp"];
  const { perguntas, problemas } = lerPerguntas({ quiz: caminhos.map((image) => ({ ...mes, image })) });
  expect(perguntas.map((p) => p.imagem)).toEqual(caminhos.map(() => "/quiz-imagens/copa.webp"));
  expect(problemas).toEqual([]);
});

test("caminho que sai da pasta das imagens não vale", () => {
  const { perguntas } = lerPerguntas({ quiz: [{ ...mes, image: "quiz/imagens/../../fotos/bianca.jpg" }] });
  expect(perguntas[0]?.imagem).toBeNull();
});

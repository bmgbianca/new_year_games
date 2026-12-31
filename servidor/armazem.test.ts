import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { Participante } from "../compartilhado/tipos";
import { carregar, salvar } from "./armazem";
import { estadoInicial, type EstadoFesta } from "./festa";
import { novoLeilao } from "./leilao/jogo";

const P: Participante[] = [
  { id: "ana", nome: "Ana", artigo: "a", foto: null, conduz: true },
  { id: "beto", nome: "Beto", artigo: "o", foto: null, conduz: false },
  { id: "caio", nome: "Caio", artigo: "o", foto: null, conduz: false },
];

const comHubAberto: EstadoFesta = {
  quiz: null,
  resolucoes: null,
  leilao: null,
  campeoes: {},
  entenderam: {},
  fase: "hub",
  lugares: {
    ana: { sessao: "s1", amuleto: "roma", cor: "rosa", pronta: true },
    beto: { sessao: "s2", amuleto: null, cor: null, pronta: false },
  },
};

let pasta: string;
let arq: string;
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "virada-armazem-"));
  arq = join(pasta, "festa.json");
});

test("arquivo que não existe devolve o estado inicial", () => {
  expect(carregar(arq, P)).toEqual(estadoInicial());
});

test("salvar e carregar devolve o mesmo estado", () => {
  salvar(arq, comHubAberto);
  expect(carregar(arq, P)).toEqual(comHubAberto);
});

test("salvar cria a pasta que falta", () => {
  const fundo = join(pasta, "a/b/festa.json");
  salvar(fundo, estadoInicial());
  expect(existsSync(fundo)).toBe(true);
});

test("salvar não deixa arquivo temporário para trás", () => {
  salvar(arq, comHubAberto);
  salvar(arq, estadoInicial());
  expect(readdirSync(pasta)).toEqual(["festa.json"]);
});

test("lixo no arquivo devolve o estado inicial", () => {
  writeFileSync(arq, "{{{");
  expect(carregar(arq, P)).toEqual(estadoInicial());
});

test.each(["null", "42", '"oi"', "[]", '{"fase":"hub"}', '{"fase":"hub","lugares":[]}'])(
  "JSON válido mas com a forma errada (%s) não derruba o carregamento",
  (conteudo) => {
    writeFileSync(arq, conteudo);
    expect(carregar(arq, P).lugares).toEqual({});
  },
);

test("descarta o que não vale e mantém o resto", () => {
  writeFileSync(
    arq,
    JSON.stringify({
      fase: "festa",
      lugares: {
        ana: { sessao: "s1", amuleto: "roma", cor: "rosa", pronta: true },
        zeca: { sessao: "s2", amuleto: "uva", cor: "azul", pronta: true }, // pessoa fora da lista
        beto: { sessao: "s3", amuleto: "abacaxi", cor: "rosa", pronta: true }, // amuleto inexistente
        caio: "oi", // forma errada
      },
    }),
  );
  expect(carregar(arq, P)).toEqual({
    quiz: null,
    resolucoes: null,
    leilao: null,
    campeoes: {},
    entenderam: {},
    fase: "sala",
    lugares: { ana: { sessao: "s1", amuleto: "roma", cor: "rosa", pronta: true } },
  });
});

test("dois lugares gravados com o mesmo amuleto: só o primeiro fica com ele", () => {
  writeFileSync(
    arq,
    JSON.stringify({
      fase: "sala",
      lugares: {
        ana: { sessao: "s1", amuleto: "roma", cor: "rosa", pronta: true },
        beto: { sessao: "s2", amuleto: "roma", cor: "azul", pronta: true },
      },
    }),
  );
  const e = carregar(arq, P);
  expect(e.lugares.ana.amuleto).toBe("roma");
  expect(e.lugares.beto).toBeUndefined();
});

test("a partida do quiz sobrevive a um reinício", () => {
  const comQuiz: EstadoFesta = {
    ...comHubAberto,
    quiz: {
      perguntas: [{ tipo: "mes", texto: "Quando?", imagem: null, opcoes: null, respostas: ["3"] }],
      rodada: 0,
      etapa: "pergunta",
      respostas: [{ ana: "3" }],
      validadas: [[]],
      prazo: 31_000,
    },
  };
  salvar(arq, comQuiz);
  expect(carregar(arq, P).quiz).toEqual(comQuiz.quiz);
});

test("partida gravada fora do formato, ou com a sala fechada, é descartada", () => {
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, quiz: { etapa: "pergunta" } }));
  expect(carregar(arq, P).quiz).toBeNull();
  const partida = { perguntas: [{ tipo: "mes", texto: "?", imagem: null, opcoes: null, respostas: ["3"] }], rodada: 0, etapa: "pergunta", respostas: [{}] };
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, fase: "sala", quiz: partida }));
  expect(carregar(arq, P).quiz).toBeNull();
});

test("a brincadeira das resoluções sobrevive a um reinício, e some com a sala fechada", () => {
  const jogo = {
    etapa: "escrever" as const,
    escritas: { ana: { resolucoes: ["a", "b", "c"], desejos: ["d", "e", "f"], palavra: "paz" } },
    cartas: [],
    vez: 0,
    prazo: null,
  };
  salvar(arq, { ...comHubAberto, resolucoes: jogo });
  expect(carregar(arq, P).resolucoes).toEqual(jogo);
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, fase: "sala", resolucoes: jogo }));
  expect(carregar(arq, P).resolucoes).toBeNull();
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, resolucoes: { etapa: "escrever" } }));
  expect(carregar(arq, P).resolucoes).toBeNull();
});

test("os vencedores das brincadeiras sobrevivem a um reinício, até com a sala fechada", () => {
  const comVencedores: EstadoFesta = { ...comHubAberto, campeoes: { retrospectiva: ["beto"], resolucoes: [] } };
  salvar(arq, comVencedores);
  expect(carregar(arq, P).campeoes).toEqual({ retrospectiva: ["beto"], resolucoes: [] });
  salvar(arq, { ...comVencedores, fase: "sala" });
  expect(carregar(arq, P).campeoes).toEqual({ retrospectiva: ["beto"], resolucoes: [] });
});

test("vencedores gravados fora do formato são descartados, e arquivo antigo carrega sem eles", () => {
  writeFileSync(
    arq,
    JSON.stringify({ ...comHubAberto, campeoes: { retrospectiva: ["beto", "zeca", 7], bingo: ["ana"], resolucoes: "ana" } }),
  );
  expect(carregar(arq, P).campeoes).toEqual({ retrospectiva: ["beto"] });
  writeFileSync(arq, JSON.stringify({ fase: "hub", lugares: {}, quiz: null, resolucoes: null }));
  expect(carregar(arq, P).campeoes).toEqual({});
});

test("o leilão sobrevive a um reinício, e some com a sala fechada ou fora do formato", () => {
  const leilao = novoLeilao(["ana", "beto"], () => 0);
  if (leilao === null) throw new Error("o leilão de teste não começou");
  salvar(arq, { ...comHubAberto, leilao });
  expect(carregar(arq, P).leilao).toEqual(leilao);
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, fase: "sala", leilao }));
  expect(carregar(arq, P).leilao).toBeNull();
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, leilao: { etapa: "lance" } }));
  expect(carregar(arq, P).leilao).toBeNull();
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, campeoes: { leilao: ["ana"] } }));
  expect(carregar(arq, P).campeoes).toEqual({ leilao: ["ana"] });
});

test("quem tocou em Ok, entendi sobrevive a um reinício", () => {
  salvar(arq, { ...comHubAberto, entenderam: { leilao: ["beto"], retrospectiva: [] } });
  expect(carregar(arq, P).entenderam).toEqual({ leilao: ["beto"], retrospectiva: [] });
});

test("quem entendeu gravado fora do formato é descartado, e arquivo antigo carrega sem ninguém", () => {
  const { entenderam: _fora, ...antigo } = comHubAberto;
  writeFileSync(arq, JSON.stringify(antigo));
  expect(carregar(arq, P).entenderam).toEqual({});
  const sujo = { leilao: ["caio", "zeca", 7, "beto", "beto"], cinema: ["ana"], resolucoes: "todos" };
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, entenderam: sujo }));
  expect(carregar(arq, P).entenderam).toEqual({ leilao: ["beto", "caio"] });
  writeFileSync(arq, JSON.stringify({ ...comHubAberto, entenderam: ["beto"] }));
  expect(carregar(arq, P).entenderam).toEqual({});
});

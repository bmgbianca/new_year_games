import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { Participante } from "../compartilhado/tipos";
import { carregar, salvar } from "./armazem";
import { estadoInicial, type EstadoFesta } from "./festa";

const P: Participante[] = [
  { id: "ana", nome: "Ana", artigo: "a", foto: null, conduz: true },
  { id: "beto", nome: "Beto", artigo: "o", foto: null, conduz: false },
  { id: "caio", nome: "Caio", artigo: "o", foto: null, conduz: false },
];

const comHubAberto: EstadoFesta = {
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

import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Participante } from "../compartilhado/tipos";
import { conferirParticipantes, PARTICIPANTES } from "./participantes";

const pasta = mkdtempSync(join(tmpdir(), "virada-fotos-"));
writeFileSync(join(pasta, "ana.jpg"), "foto");

const ana: Participante = { id: "ana", nome: "Ana", artigo: "a", foto: "ana.jpg", conduz: true };
const beto: Participante = { id: "beto", nome: "Beto", artigo: "o", foto: null, conduz: false };

test("uma lista certa não tem problema nenhum", () => expect(conferirParticipantes([ana, beto], pasta)).toEqual([]));

test("a lista de verdade do app está certa", () =>
  expect(conferirParticipantes(PARTICIPANTES, "fotos")).toEqual([]));

test("sem ninguém conduzindo, ninguém abriria as brincadeiras", () =>
  expect(conferirParticipantes([{ ...ana, conduz: false }, beto], pasta).join(" ")).toMatch(/conduz/));

test("duas pessoas conduzindo", () =>
  expect(conferirParticipantes([ana, { ...beto, conduz: true }], pasta).join(" ")).toMatch(/conduz/));

test("id repetido", () =>
  expect(conferirParticipantes([ana, { ...beto, id: "ana" }], pasta).join(" ")).toMatch(/repetido.*ana/));

test("id com acento, maiúscula ou espaço", () => {
  for (const id of ["João", "ana maria", "Ana", ""]) {
    expect(conferirParticipantes([ana, { ...beto, id }], pasta), id).not.toEqual([]);
  }
});

test("nome vazio ou repetido", () => {
  expect(conferirParticipantes([ana, { ...beto, nome: " " }], pasta)).not.toEqual([]);
  expect(conferirParticipantes([ana, { ...beto, nome: "Ana" }], pasta).join(" ")).toMatch(/nome.*Ana/);
});

test("foto que não existe na pasta, ou com nome fora do padrão", () => {
  expect(conferirParticipantes([ana, { ...beto, foto: "beto.jpg" }], pasta).join(" ")).toMatch(/beto\.jpg/);
  expect(conferirParticipantes([ana, { ...beto, foto: "../ana.jpg" }], pasta)).not.toEqual([]);
  expect(conferirParticipantes([ana, { ...beto, foto: "Beto.JPG" }], pasta)).not.toEqual([]);
});

test("mais gente do que amuletos, ou ninguém", () => {
  const oito = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, nome: `P${i}`, artigo: "a" as const, foto: null, conduz: i === 0 }));
  expect(conferirParticipantes(oito, pasta).join(" ")).toMatch(/amuleto/);
  expect(conferirParticipantes([], pasta)).not.toEqual([]);
});

test("artigo que não é \"a\" nem \"o\"", () => {
  const semArtigo = { id: "beto", nome: "Beto", foto: null, conduz: false } as unknown as Participante;
  expect(conferirParticipantes([ana, semArtigo], pasta).join(" ")).toMatch(/artigo.*Beto/);
  expect(conferirParticipantes([ana, { ...beto, artigo: "os" as "o" }], pasta).join(" ")).toMatch(/artigo/);
});

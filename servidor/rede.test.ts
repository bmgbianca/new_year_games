import { afterEach, expect, test } from "vitest";
import type { EstadoPublico } from "../compartilhado/tipos";
import { celular, subir, type Celular, type Servidor } from "./apoio-de-teste";

const abertos: Celular[] = [];
const servidores: Servidor[] = [];

async function novoServidor(arquivo?: string): Promise<Servidor> {
  const s = await subir({ arquivo });
  servidores.push(s);
  return s;
}
function novoCelular(s: Servidor, sessao: string, chave?: string): Celular {
  const c = celular(s.url, sessao, chave);
  abertos.push(c);
  return c;
}
afterEach(async () => {
  for (const c of abertos.splice(0)) c.fechar();
  for (const s of servidores.splice(0)) await s.fechar();
});

const pessoa = (e: EstadoPublico, id: string) => e.pessoas.find((p) => p.id === id)!;
const pegarRoma = { tipo: "escolherAmuleto", amuleto: "roma" } as const;

test("chave errada é recusada com a mensagem 'chave'", async () => {
  const s = await novoServidor();
  expect(await novoCelular(s, "sessao-ana", "errada").erroDeConexao()).toBe("chave");
});

test.each(["curta", "x".repeat(65), 12345678, null])("sessão inválida (%j) é recusada com a mensagem 'sessao'", async (sessao) => {
  const s = await novoServidor();
  expect(await novoCelular(s, sessao as string).erroDeConexao()).toBe("sessao");
});

test("ao conectar recebe o estado com três pessoas e voce nulo", async () => {
  const s = await novoServidor();
  const e = await novoCelular(s, "sessao-ana").estado();
  expect(e.fase).toBe("sala");
  expect(e.voce).toBeNull();
  expect(e.pessoas.map((p) => p.id)).toEqual(["ana", "beto", "caio"]);
});

test("uma pessoa entra e a outra vê em menos de um segundo", async () => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  const b = novoCelular(s, "sessao-beto");
  expect(await a.agir({ tipo: "entrar", pessoa: "ana" })).toEqual({ ok: true });
  expect((await b.estado((e) => pessoa(e, "ana").entrou)).voce).toBeNull();
  expect((await a.estado((e) => e.voce === "ana")).voce).toBe("ana");
});

test("corrida pelo mesmo amuleto: uma resposta ok, a outra amuleto-ocupado", async () => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  const b = novoCelular(s, "sessao-beto");
  await a.agir({ tipo: "entrar", pessoa: "ana" });
  await b.agir({ tipo: "entrar", pessoa: "beto" });
  const respostas = await Promise.all([a.agir(pegarRoma), b.agir(pegarRoma)]);
  expect(respostas.filter((r) => r.ok)).toHaveLength(1);
  expect(respostas.find((r) => !r.ok)).toEqual({ ok: false, motivo: "amuleto-ocupado" });
});

test.each([
  null,
  42,
  "entrar",
  [],
  {},
  { tipo: "voar" },
  { tipo: "entrar" },
  { tipo: "entrar", pessoa: 5 },
  { tipo: "entrar", pessoa: "ana", assumir: "sim" },
  { tipo: "escolherAmuleto", amuleto: "abacaxi" },
  { tipo: "escolherAmuleto" },
  { tipo: "escolherCor", cor: "bege" },
])("ação malformada %j responde acao-invalida e o servidor segue de pé", async (dados) => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  expect(await a.agirCru(dados)).toEqual({ ok: false, motivo: "acao-invalida" });
  expect((await a.agir({ tipo: "entrar", pessoa: "ana" })).ok).toBe(true);
});

test("ação enviada sem função de resposta não derruba o servidor", async () => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  await a.estado();
  a.socket.emit("acao", { tipo: "entrar", pessoa: "ana" });
  a.socket.emit("acao");
  a.socket.emit("acao", null, "não sou função");
  expect((await a.estado((e) => e.voce === "ana")).voce).toBe("ana");
});

test("uma ação recusada pelas regras devolve o motivo", async () => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  expect(await a.agir({ tipo: "confirmar" })).toEqual({ ok: false, motivo: "sem-lugar" });
});

test("desconectar marca ausente; reconectar com a mesma sessão desmarca", async () => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  const b = novoCelular(s, "sessao-beto");
  await a.agir({ tipo: "entrar", pessoa: "ana" });
  expect(pessoa(await b.estado((e) => pessoa(e, "ana").entrou), "ana").ausente).toBe(false);
  a.fechar();
  await b.estado((e) => pessoa(e, "ana").ausente);
  const a2 = novoCelular(s, "sessao-ana");
  expect((await a2.estado()).voce).toBe("ana");
  await b.estado((e) => !pessoa(e, "ana").ausente);
});

test("duas conexões da mesma sessão: fechar uma não marca ausente", async () => {
  const s = await novoServidor();
  const aba1 = novoCelular(s, "sessao-ana");
  const aba2 = novoCelular(s, "sessao-ana");
  const b = novoCelular(s, "sessao-beto");
  await aba1.agir({ tipo: "entrar", pessoa: "ana" });
  expect((await aba2.estado((e) => e.voce === "ana")).voce).toBe("ana");
  aba1.fechar();
  // Uma ação qualquer de b provoca nova difusão: ana tem de seguir presente.
  await b.agir({ tipo: "entrar", pessoa: "beto" });
  const depois = await b.estado((e) => e.voce === "beto");
  expect(pessoa(depois, "ana").ausente).toBe(false);
  aba2.fechar();
  await b.estado((e) => pessoa(e, "ana").ausente);
});

test("reiniciar o servidor com o mesmo arquivo mantém todo mundo onde estava", async () => {
  const s1 = await novoServidor();
  const a = novoCelular(s1, "sessao-ana");
  await a.agir({ tipo: "entrar", pessoa: "ana" });
  await a.agir(pegarRoma);
  await a.agir({ tipo: "escolherCor", cor: "rosa" });
  await a.agir({ tipo: "confirmar" });
  expect(await a.agir({ tipo: "abrirHub" })).toEqual({ ok: true });
  a.fechar();
  await s1.fechar();

  const s2 = await novoServidor(s1.arquivo);
  const e = await novoCelular(s2, "sessao-ana").estado();
  expect(e).toMatchObject({ fase: "hub", voce: "ana" });
  expect(pessoa(e, "ana")).toMatchObject({ amuleto: "roma", cor: "rosa", pronta: true, ausente: false });
});

test("recomeçar devolve todos à primeira tela", async () => {
  const s = await novoServidor();
  const a = novoCelular(s, "sessao-ana");
  const b = novoCelular(s, "sessao-beto");
  await a.agir({ tipo: "entrar", pessoa: "ana" });
  await b.agir({ tipo: "entrar", pessoa: "beto" });
  await b.estado((e) => e.voce === "beto");
  expect(await a.agir({ tipo: "recomecar" })).toEqual({ ok: true });
  for (const c of [a, b]) {
    const e = await c.estado((x) => x.voce === null);
    expect(e.pessoas.every((p) => !p.entrou)).toBe(true);
  }
});

test("quiz: quem conduz começa e todo celular recebe a pergunta, sem a resposta certa", async () => {
  const comQuiz = await subir({
    perguntas: () => [
      { tipo: "texto", texto: "Qual é a senha?", imagem: null, opcoes: null, respostas: ["resposta-secreta"] },
    ],
  });
  const ana = celular(comQuiz.url, "sessao-da-ana");
  const beto = celular(comQuiz.url, "sessao-do-beto");
  try {
    for (const acao of [
      { tipo: "entrar", pessoa: "ana" },
      { tipo: "escolherAmuleto", amuleto: "roma" },
      { tipo: "escolherCor", cor: "rosa" },
      { tipo: "confirmar" },
      { tipo: "abrirHub" },
      { tipo: "quizComecar" },
    ] as const) {
      expect(await ana.agir(acao)).toEqual({ ok: true });
    }
    const visto = await beto.estado((e) => e.quiz !== null);
    expect(visto.quiz?.pergunta.texto).toBe("Qual é a senha?");
    expect(JSON.stringify(visto)).not.toContain("resposta-secreta");

    expect(await ana.agir({ tipo: "quizResponder", resposta: "Resposta secreta" })).toEqual({ ok: true });
    const revelado = await beto.estado((e) => e.quiz?.etapa === "resposta");
    expect(revelado.quiz).toMatchObject({ gabarito: "resposta-secreta", acertaram: ["ana"] });
  } finally {
    ana.fechar();
    beto.fechar();
    await comQuiz.fechar();
  }
});

test("quiz sem arquivo de perguntas: começar devolve sem-perguntas", async () => {
  const s = await novoServidor();
  const a = celular(s.url, "sessao-da-ana");
  try {
    for (const acao of [
      { tipo: "entrar", pessoa: "ana" },
      { tipo: "escolherAmuleto", amuleto: "roma" },
      { tipo: "escolherCor", cor: "rosa" },
      { tipo: "confirmar" },
      { tipo: "abrirHub" },
    ] as const) {
      await a.agir(acao);
    }
    expect(await a.agir({ tipo: "quizComecar" })).toEqual({ ok: false, motivo: "sem-perguntas" });
  } finally {
    a.fechar();
  }
});

test("quiz: esgotado o tempo, a resposta aparece sozinha para todos, mesmo sem ninguém responder", async () => {
  const rapido = await subir({
    perguntas: () => [{ tipo: "texto", texto: "Rápido!", imagem: null, opcoes: null, respostas: ["sim"] }],
    tempoDoQuizMs: 150,
  });
  const ana = celular(rapido.url, "sessao-da-ana");
  try {
    for (const acao of [
      { tipo: "entrar", pessoa: "ana" },
      { tipo: "escolherAmuleto", amuleto: "roma" },
      { tipo: "escolherCor", cor: "rosa" },
      { tipo: "confirmar" },
      { tipo: "abrirHub" },
      { tipo: "quizComecar" },
    ] as const) {
      expect(await ana.agir(acao)).toEqual({ ok: true });
    }
    const aberta = await ana.estado((e) => e.quiz?.etapa === "pergunta");
    expect(aberta.quiz?.restaMs).toBeGreaterThan(0);
    expect(aberta.quiz?.restaMs).toBeLessThanOrEqual(150);
    const fechada = await ana.estado((e) => e.quiz?.etapa === "resposta");
    expect(fechada.quiz).toMatchObject({ gabarito: "sim", acertaram: [], minhaResposta: null });
  } finally {
    ana.fechar();
    await rapido.fechar();
  }
});

test("resoluções: cada celular recebe só as resoluções dos outros, e todos veem a mesma revelação", async () => {
  const s = await novoServidor();
  const ana = novoCelular(s, "sessao-da-ana");
  const beto = novoCelular(s, "sessao-do-beto");
  const pronto = (pessoa: string, amuleto: "roma" | "uva") =>
    [
      { tipo: "entrar", pessoa },
      { tipo: "escolherAmuleto", amuleto },
      { tipo: "escolherCor", cor: "rosa" },
      { tipo: "confirmar" },
    ] as const;
  for (const acao of pronto("ana", "roma")) expect(await ana.agir(acao)).toEqual({ ok: true });
  for (const acao of pronto("beto", "uva")) expect(await beto.agir(acao)).toEqual({ ok: true });
  expect(await ana.agir({ tipo: "abrirHub" })).toEqual({ ok: true });
  expect(await ana.agir({ tipo: "resolucoesComecar" })).toEqual({ ok: true });
  expect(await ana.agir({ tipo: "resolucoesEscrever", textos: ["segredo da ana 1", "segredo da ana 2", "segredo da ana 3"] })).toEqual({ ok: true });
  expect(await beto.agir({ tipo: "resolucoesEscrever", textos: ["promessa do beto 1", "promessa do beto 2", "promessa do beto 3"] })).toEqual({ ok: true });
  const antes = await beto.estado((e) => e.resolucoes?.escreveram.length === 2);
  expect(JSON.stringify(antes)).not.toContain("segredo da ana");

  expect(await ana.agir({ tipo: "resolucoesDistribuir" })).toEqual({ ok: true });
  const doBeto = await beto.estado((e) => e.resolucoes?.etapa === "adivinhar");
  const daAna = await ana.estado((e) => e.resolucoes?.etapa === "adivinhar");
  expect(doBeto.resolucoes?.recebidas.map((r) => r.texto).sort()).toEqual(["segredo da ana 1", "segredo da ana 2", "segredo da ana 3"]);
  expect(daAna.resolucoes?.recebidas.every((r) => r.texto.startsWith("promessa do beto"))).toBe(true);

  const palpites = (e: EstadoPublico, em: string) => Object.fromEntries((e.resolucoes?.recebidas ?? []).map((r) => [r.id, em]));
  expect(await beto.agir({ tipo: "resolucoesPalpitar", palpites: palpites(doBeto, "ana") })).toEqual({ ok: true });
  expect(await ana.agir({ tipo: "resolucoesPalpitar", palpites: palpites(daAna, "beto") })).toEqual({ ok: true });
  const fechada = await beto.estado((e) => e.resolucoes?.etapa === "revelar");
  expect(fechada.resolucoes?.naMesa).toMatchObject({ numero: 1, total: 6, aberta: false, autor: null });
  expect(await beto.agir({ tipo: "resolucoesAvancar" })).toEqual({ ok: false, motivo: "so-quem-conduz" });
  expect(await ana.agir({ tipo: "resolucoesAvancar" })).toEqual({ ok: true });
  const aberta = await beto.estado((e) => e.resolucoes?.naMesa?.aberta === true);
  expect(aberta.resolucoes?.naMesa?.acertou).toBe(true);
});

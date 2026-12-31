import { afterEach, expect, test } from "vitest";
import type { Acao, EstadoPublico } from "../compartilhado/tipos";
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
    // Responder não revela: a resposta só sai quando quem conduz exibe (ou quando o tempo acaba).
    expect((await beto.estado((e) => e.quiz?.responderam.length === 1)).quiz).toMatchObject({ etapa: "pergunta", gabarito: null });
    expect(await ana.agir({ tipo: "quizRevelar" })).toEqual({ ok: true });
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

const pronto = (pessoa: string, amuleto: "roma" | "uva") =>
  [
    { tipo: "entrar", pessoa },
    { tipo: "escolherAmuleto", amuleto },
    { tipo: "escolherCor", cor: "rosa" },
    { tipo: "confirmar" },
  ] as const;
const escritasDe = (quem: string): Acao => ({
  tipo: "resolucoesEscrever",
  resolucoes: [`segredo ${quem} 1`, `segredo ${quem} 2`, `segredo ${quem} 3`],
  desejos: [`desejo ${quem} 1`, `desejo ${quem} 2`, `desejo ${quem} 3`],
  palavra: `palavra-${quem}`,
});

test("resoluções: todos veem a mesma carta, votam, e o autor só chega aos celulares com a votação fechada", async () => {
  const s = await novoServidor();
  const ana = novoCelular(s, "sessao-da-ana");
  const beto = novoCelular(s, "sessao-do-beto");
  for (const acao of pronto("ana", "roma")) expect(await ana.agir(acao)).toEqual({ ok: true });
  for (const acao of pronto("beto", "uva")) expect(await beto.agir(acao)).toEqual({ ok: true });
  expect(await ana.agir({ tipo: "abrirHub" })).toEqual({ ok: true });
  // Quem conduz só começa depois de os outros tocarem em "Ok, entendi" nas regras.
  expect(await ana.agir({ tipo: "resolucoesComecar" })).toEqual({ ok: false, motivo: "faltam-entender" });
  expect(await beto.agir({ tipo: "entendi", brincadeira: "resolucoes" })).toEqual({ ok: true });
  expect((await ana.estado((e) => e.entenderam.resolucoes !== undefined)).entenderam).toEqual({ resolucoes: ["beto"] });
  expect(await ana.agir({ tipo: "resolucoesComecar" })).toEqual({ ok: true });
  expect(await ana.agir(escritasDe("ana"))).toEqual({ ok: true });
  expect(await beto.agir(escritasDe("beto"))).toEqual({ ok: true });
  const antes = await beto.estado((e) => e.resolucoes?.escreveram.length === 2);
  expect(JSON.stringify(antes)).not.toContain("segredo ana");

  expect(await beto.agir({ tipo: "resolucoesLiberar" })).toEqual({ ok: false, motivo: "so-quem-conduz" });
  expect(await ana.agir({ tipo: "resolucoesLiberar" })).toEqual({ ok: true });
  const doBeto = await beto.estado((e) => e.resolucoes?.etapa === "votar");
  const daAna = await ana.estado((e) => e.resolucoes?.etapa === "votar");
  expect(doBeto.resolucoes?.naMesa).toMatchObject({ numero: 1, total: 14, tipo: "resolucao", autores: null, votos: null });
  expect(doBeto.resolucoes?.naMesa?.texto).toBe(daAna.resolucoes?.naMesa?.texto);
  expect(doBeto.resolucoes?.naMesa?.restaMs).toBeGreaterThan(14_000);
  expect(doBeto.resolucoes?.naMesa?.minha).not.toBe(daAna.resolucoes?.naMesa?.minha);

  // Com duas pessoas, só vota quem não escreveu a carta; com o voto dela, o autor aparece para todos.
  const [autor, eleitor, idDoAutor] = daAna.resolucoes?.naMesa?.minha ? [ana, beto, "ana"] : [beto, ana, "beto"];
  expect(await autor.agir({ tipo: "resolucoesVotar", em: idDoAutor === "ana" ? "beto" : "ana" })).toEqual({ ok: false, motivo: "acao-invalida" });
  expect(await eleitor.agir({ tipo: "resolucoesVotar", em: idDoAutor })).toEqual({ ok: true });
  const revelada = await beto.estado((e) => e.resolucoes?.etapa === "revelar");
  expect(revelada.resolucoes?.naMesa).toMatchObject({ autores: [idDoAutor], restaMs: null });
  expect(revelada.resolucoes?.naMesa?.acertaram).toHaveLength(1);
  expect(await beto.agir({ tipo: "resolucoesAvancar" })).toEqual({ ok: false, motivo: "so-quem-conduz" });
  expect(await ana.agir({ tipo: "resolucoesAvancar" })).toEqual({ ok: true });
  const segunda = await beto.estado((e) => e.resolucoes?.naMesa?.numero === 2);
  expect(segunda.resolucoes).toMatchObject({ etapa: "votar", naMesa: { votaram: [], autores: null } });
});

test("resoluções: esgotado o tempo da votação, o autor aparece sozinho para todos, mesmo sem ninguém votar", async () => {
  const rapido = await subir({ tempoDeVotoMs: 150 });
  const ana = celular(rapido.url, "sessao-da-ana");
  const beto = celular(rapido.url, "sessao-do-beto");
  try {
    for (const acao of pronto("ana", "roma")) expect(await ana.agir(acao)).toEqual({ ok: true });
    for (const acao of pronto("beto", "uva")) expect(await beto.agir(acao)).toEqual({ ok: true });
    expect(await ana.agir({ tipo: "abrirHub" })).toEqual({ ok: true });
    expect(await beto.agir({ tipo: "entendi", brincadeira: "resolucoes" })).toEqual({ ok: true });
    for (const acao of [{ tipo: "resolucoesComecar" }, escritasDe("ana")] as const) {
      expect(await ana.agir(acao)).toEqual({ ok: true });
    }
    expect(await beto.agir(escritasDe("beto"))).toEqual({ ok: true });
    expect(await ana.agir({ tipo: "resolucoesLiberar" })).toEqual({ ok: true });
    const aberta = await beto.estado((e) => e.resolucoes?.etapa === "votar");
    expect(aberta.resolucoes?.naMesa?.restaMs).toBeGreaterThan(0);
    expect(aberta.resolucoes?.naMesa?.restaMs).toBeLessThanOrEqual(150);
    const fechada = await beto.estado((e) => e.resolucoes?.etapa === "revelar");
    expect(fechada.resolucoes?.naMesa).toMatchObject({ numero: 1, votaram: [], acertaram: [] });
    expect(fechada.resolucoes?.naMesa?.autores).toHaveLength(1);
  } finally {
    ana.fechar();
    beto.fechar();
    await rapido.fechar();
  }
});

test("leilão: lances secretos entre os celulares, e passado o tempo o servidor revela sozinho", async () => {
  const rapido = await subir({ tempoDeLanceMs: 200 });
  const ana = celular(rapido.url, "sessao-da-ana");
  const beto = celular(rapido.url, "sessao-do-beto");
  try {
    for (const acao of pronto("ana", "roma")) expect(await ana.agir(acao)).toEqual({ ok: true });
    for (const acao of pronto("beto", "uva")) expect(await beto.agir(acao)).toEqual({ ok: true });
    expect(await ana.agir({ tipo: "abrirHub" })).toEqual({ ok: true });
    expect(await beto.agir({ tipo: "leilaoComecar" })).toEqual({ ok: false, motivo: "so-quem-conduz" });
    expect(await beto.agir({ tipo: "entendi", brincadeira: "leilao" })).toEqual({ ok: true });
    expect(await ana.agir({ tipo: "leilaoComecar" })).toEqual({ ok: true });
    const aberta = await beto.estado((e) => e.leilao?.etapa === "lance");
    expect(aberta.leilao).toMatchObject({ rodada: 1, total: 12, meuSaldo: 1000, jogadores: ["ana", "beto"] });
    expect(aberta.leilao?.restaMs).toBeLessThanOrEqual(200);

    expect(await ana.agir({ tipo: "leilaoLance", valor: 775 })).toEqual({ ok: true });
    const doBeto = await beto.estado((e) => e.leilao?.deramLance.length === 1);
    expect(JSON.stringify(doBeto)).not.toContain("775");

    const revelada = await beto.estado((e) => e.leilao?.etapa === "revelar");
    expect(revelada.leilao?.arremate?.lances).toContainEqual(expect.objectContaining({ pessoa: "ana", valor: 775 }));
    expect(revelada.leilao?.arremate?.lances).toContainEqual(expect.objectContaining({ pessoa: "beto", emBranco: true }));
  } finally {
    ana.fechar();
    beto.fechar();
    await rapido.fechar();
  }
});

test("leilão: no empate o servidor abre o desempate sozinho e, sem ninguém aumentar, decide no sorteio", async () => {
  const rapido = await subir({ tempoDeLanceMs: 200 });
  const ana = celular(rapido.url, "sessao-da-ana");
  const beto = celular(rapido.url, "sessao-do-beto");
  try {
    for (const acao of pronto("ana", "roma")) expect(await ana.agir(acao)).toEqual({ ok: true });
    for (const acao of pronto("beto", "uva")) expect(await beto.agir(acao)).toEqual({ ok: true });
    expect(await ana.agir({ tipo: "abrirHub" })).toEqual({ ok: true });
    expect(await beto.agir({ tipo: "entendi", brincadeira: "leilao" })).toEqual({ ok: true });
    expect(await ana.agir({ tipo: "leilaoComecar" })).toEqual({ ok: true });
    // Os dois oferecem o mesmo: empata, seja a carta de sorte ou de azar.
    expect(await ana.agir({ tipo: "leilaoLance", valor: 100 })).toEqual({ ok: true });
    expect(await beto.agir({ tipo: "leilaoLance", valor: 100 })).toEqual({ ok: true });
    const empate = await beto.estado((e) => e.leilao?.desempate != null);
    expect(empate.leilao).toMatchObject({ etapa: "lance", desempate: { entre: ["ana", "beto"], valor: 100, numero: 1 }, deramLance: [] });
    const revelada = await beto.estado((e) => e.leilao?.etapa === "revelar");
    expect(revelada.leilao?.arremate).toMatchObject({ sorteio: true, desempates: 1 });
  } finally {
    ana.fechar();
    beto.fechar();
    await rapido.fechar();
  }
});

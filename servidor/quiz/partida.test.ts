import { describe, expect, test } from "vitest";
import {
  avancar,
  comPrazo,
  lerPartida,
  novaPartida,
  responder,
  respostaValida,
  revelar,
  sortear,
  tempoEsgotado,
  todosResponderam,
  validar,
  visaoDoQuiz,
  type EstadoQuiz,
} from "./partida";
import type { Pergunta } from "./perguntas";

/** Perguntas de mentira: a resposta certa de todas é "certo". */
const perguntas = (n: number): Pergunta[] =>
  Array.from({ length: n }, (_, i) => ({
    tipo: "texto" as const,
    texto: `Pergunta ${i + 1}?`,
    imagem: null,
    opcoes: null,
    respostas: ["certo"],
  }));

/** Joga uma rodada: cada pessoa responde certo (true) ou errado (false); depois revela. */
function rodada(q: EstadoQuiz, acertos: Record<string, boolean>): EstadoQuiz {
  let e = q;
  for (const [pessoa, acerta] of Object.entries(acertos)) e = responder(e, pessoa, acerta ? "certo" : "errado") as EstadoQuiz;
  return revelar(e) as EstadoQuiz;
}

/** Joga n rodadas iguais, avançando entre elas (para na resposta revelada da última). */
function jogar(q: EstadoQuiz, n: number, acertos: Record<string, boolean>): EstadoQuiz {
  let e = q;
  for (let i = 0; i < n; i++) {
    if (i > 0) e = avancar(e) as EstadoQuiz;
    e = rodada(e, acertos);
  }
  return e;
}

describe("começo", () => {
  test("sem perguntas não há partida", () => expect(novaPartida([])).toBeNull());

  test("a partida fica com 15 perguntas no máximo e começa na primeira", () => {
    const q = novaPartida(perguntas(20)) as EstadoQuiz;
    expect(q.perguntas).toHaveLength(15);
    expect(q.rodada).toBe(0);
    expect(q.etapa).toBe("pergunta");
  });

  test("sortear embaralha sem perder nem repetir nada", () => {
    const lista = [1, 2, 3, 4, 5, 6, 7, 8];
    const sorteada = sortear(lista, () => 0.3);
    expect(sorteada).not.toEqual(lista);
    expect([...sorteada].sort()).toEqual(lista);
    expect(lista).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("uma rodada", () => {
  const q = novaPartida(perguntas(12)) as EstadoQuiz;

  test("a visão de quem joga não leva a resposta certa antes da hora", () => {
    const v = visaoDoQuiz(responder(q, "ana", "certo") as EstadoQuiz, "beto");
    expect(v.etapa).toBe("pergunta");
    expect(v.pergunta).toEqual({ tipo: "texto", texto: "Pergunta 1?", imagem: null, opcoes: null });
    expect(v.gabarito).toBeNull();
    expect(v.acertaram).toBeNull();
    expect(v.responderam).toEqual(["ana"]);
    expect(v.minhaResposta).toBeNull();
    expect(JSON.stringify(v)).not.toContain("certo");
  });

  test("cada um vê a própria resposta e pode trocar até a revelação", () => {
    let e = responder(q, "ana", "errado") as EstadoQuiz;
    e = responder(e, "ana", "certo") as EstadoQuiz;
    expect(visaoDoQuiz(e, "ana").minhaResposta).toBe("certo");
    expect(visaoDoQuiz(revelar(e) as EstadoQuiz, "ana").acertaram).toEqual(["ana"]);
  });

  test("revelada a resposta, aparecem o gabarito, quem acertou e o placar", () => {
    const v = visaoDoQuiz(rodada(q, { ana: true, beto: false }), "beto");
    expect(v.etapa).toBe("resposta");
    expect(v.gabarito).toBe("certo");
    expect(v.acertaram).toEqual(["ana"]);
    expect(v.placar).toEqual([
      { pessoa: "ana", pontos: 1 },
      { pessoa: "beto", pontos: 0 },
    ]);
    expect(v.ultima).toBe(false);
  });

  test("depois de revelada ninguém responde mais", () =>
    expect(responder(rodada(q, { ana: true }), "beto", "certo")).toBeNull());

  test("o placar não conta a rodada que ainda está aberta", () => {
    const e = responder(avancar(rodada(q, { ana: true })) as EstadoQuiz, "ana", "certo") as EstadoQuiz;
    expect(visaoDoQuiz(e, "ana").placar).toEqual([{ pessoa: "ana", pontos: 1 }]);
    expect(visaoDoQuiz(e, "ana").rodada).toBe(2);
  });

  test("só se avança com a resposta revelada, e só se revela com a pergunta aberta", () => {
    expect(avancar(q)).toBeNull();
    expect(revelar(rodada(q, { ana: true }))).toBeNull();
  });

  test("todos responderam: olha só para quem está jogando", () => {
    const e = responder(q, "ana", "certo") as EstadoQuiz;
    expect(todosResponderam(e, ["ana", "beto"])).toBe(false);
    expect(todosResponderam(e, ["ana"])).toBe(true);
    expect(todosResponderam(e, [])).toBe(false);
  });

  test("o mês certo aparece pelo nome", () => {
    const deMes = novaPartida([{ tipo: "mes", texto: "Quando?", imagem: null, opcoes: null, respostas: ["3"] }]) as EstadoQuiz;
    const v = visaoDoQuiz(revelar(responder(deMes, "ana", "3") as EstadoQuiz) as EstadoQuiz, "ana");
    expect(v.gabarito).toBe("Março");
    expect(v.acertaram).toEqual(["ana"]);
  });
});

describe("respostas aceitas", () => {
  const de = (tipo: Pergunta["tipo"], opcoes: string[] | null = null): Pergunta => ({
    tipo,
    texto: "?",
    imagem: null,
    opcoes,
    respostas: ["x"],
  });

  test("mês: de 1 a 12", () => {
    expect(respostaValida(de("mes"), "1")).toBe(true);
    expect(respostaValida(de("mes"), "12")).toBe(true);
    expect(respostaValida(de("mes"), "13")).toBe(false);
    expect(respostaValida(de("mes"), "março")).toBe(false);
  });

  test("opções: só uma das que foram mostradas", () => {
    expect(respostaValida(de("opcoes", ["Ana", "Beto"]), "Beto")).toBe(true);
    expect(respostaValida(de("opcoes", ["Ana", "Beto"]), "Caio")).toBe(false);
  });

  test("digitada: algum texto, até 80 letras", () => {
    expect(respostaValida(de("texto"), "qualquer coisa")).toBe(true);
    expect(respostaValida(de("texto"), "   ")).toBe(false);
    expect(respostaValida(de("texto"), "a".repeat(81))).toBe(false);
  });
});

describe("fim e desempate", () => {
  const q = novaPartida(perguntas(15)) as EstadoQuiz;

  test("com um líder, a décima pergunta é a última", () => {
    const e = jogar(q, 10, { ana: true, beto: false });
    expect(visaoDoQuiz(e, "ana").ultima).toBe(true);
    const fim = avancar(e) as EstadoQuiz;
    expect(fim.etapa).toBe("fim");
    expect(visaoDoQuiz(fim, "ana").vencedores).toEqual(["ana"]);
    expect(avancar(fim)).toBeNull();
  });

  test("a nona pergunta nunca é a última", () =>
    expect(visaoDoQuiz(jogar(q, 9, { ana: true, beto: false }), "ana").ultima).toBe(false));

  test("empate em primeiro na décima: as perguntas continuam, uma de cada vez", () => {
    let e = jogar(q, 10, { ana: true, beto: true, caio: false });
    expect(visaoDoQuiz(e, "ana").ultima).toBe(false);
    e = avancar(e) as EstadoQuiz;
    expect(visaoDoQuiz(e, "ana")).toMatchObject({ etapa: "pergunta", rodada: 11, desempate: true, previstas: 11 });
    e = rodada(e, { ana: true, beto: false, caio: true });
    expect(visaoDoQuiz(e, "ana").ultima).toBe(true);
    expect(visaoDoQuiz(avancar(e) as EstadoQuiz, "beto").vencedores).toEqual(["ana"]);
  });

  test("empate que chega à décima quinta: os primeiros dividem", () => {
    const e = jogar(q, 15, { ana: true, beto: true, caio: false });
    expect(visaoDoQuiz(e, "ana").ultima).toBe(true);
    const fim = avancar(e) as EstadoQuiz;
    expect(fim.etapa).toBe("fim");
    expect(visaoDoQuiz(fim, "caio").vencedores).toEqual(["ana", "beto"]);
  });

  test("com menos de dez perguntas no arquivo, a partida acaba quando elas acabam", () => {
    const curta = jogar(novaPartida(perguntas(3)) as EstadoQuiz, 3, { ana: true, beto: true });
    expect(visaoDoQuiz(curta, "ana")).toMatchObject({ ultima: true, previstas: 3, desempate: false });
    expect(visaoDoQuiz(avancar(curta) as EstadoQuiz, "ana").vencedores).toEqual(["ana", "beto"]);
  });

  test("antes do desempate a partida anuncia dez perguntas", () =>
    expect(visaoDoQuiz(q, "ana")).toMatchObject({ rodada: 1, previstas: 10, desempate: false }));
});

describe("partida gravada", () => {
  const q = rodada(novaPartida(perguntas(3)) as EstadoQuiz, { ana: true });

  test("o que foi gravado volta igual", () => expect(lerPartida(JSON.parse(JSON.stringify(q)))).toEqual(q));

  test("qualquer coisa fora do formato vira nenhuma partida", () => {
    expect(lerPartida(null)).toBeNull();
    expect(lerPartida({ ...q, etapa: "outra" })).toBeNull();
    expect(lerPartida({ ...q, rodada: 7 })).toBeNull();
    expect(lerPartida({ ...q, perguntas: [] })).toBeNull();
    expect(lerPartida({ ...q, perguntas: [{ tipo: "mes" }] })).toBeNull();
    expect(lerPartida({ ...q, respostas: [{ ana: 3 }] })).toBeNull();
  });
});

describe("tempo para responder", () => {
  const q = comPrazo(novaPartida(perguntas(3)) as EstadoQuiz, 1_000, 30_000);

  test("a pergunta aberta sabe quando fecha, e cada celular recebe quanto falta", () => {
    expect(q.prazo).toBe(31_000);
    expect(visaoDoQuiz(q, "ana", 1_000).restaMs).toBe(30_000);
    expect(visaoDoQuiz(q, "ana", 21_000).restaMs).toBe(10_000);
    expect(visaoDoQuiz(q, "ana", 99_000).restaMs).toBe(0);
  });

  test("o tempo só se esgota na hora marcada, e só com a pergunta aberta", () => {
    expect(tempoEsgotado(q, 30_999)).toBe(false);
    expect(tempoEsgotado(q, 31_000)).toBe(true);
    expect(tempoEsgotado(revelar(q) as EstadoQuiz, 99_000)).toBe(false);
    expect(tempoEsgotado(novaPartida(perguntas(3)) as EstadoQuiz, 99_000)).toBe(false);
  });

  test("com a resposta revelada não há contagem", () =>
    expect(visaoDoQuiz(revelar(q) as EstadoQuiz, "ana", 5_000).restaMs).toBeNull());

  test("uma partida sem prazo não mostra contagem", () =>
    expect(visaoDoQuiz(novaPartida(perguntas(3)) as EstadoQuiz, "ana", 5_000).restaMs).toBeNull());

  test("quem não respondeu a tempo fica em branco: não acerta e não pontua", () => {
    const v = visaoDoQuiz(revelar(responder(q, "ana", "certo") as EstadoQuiz) as EstadoQuiz, "beto", 40_000);
    expect(v.acertaram).toEqual(["ana"]);
    expect(v.minhaResposta).toBeNull();
    expect(v.placar).toEqual([{ pessoa: "ana", pontos: 1 }]);
  });

  test("o prazo é gravado junto com a partida; prazo fora do formato descarta a partida", () => {
    expect(lerPartida(JSON.parse(JSON.stringify(q)))).toEqual(q);
    expect(lerPartida({ ...q, prazo: "já" })).toBeNull();
    expect(lerPartida({ ...q, prazo: undefined })).toBeNull();
  });
});

describe("validação por quem conduz", () => {
  const q = novaPartida(perguntas(12)) as EstadoQuiz;
  /** A ana acertou; o app recusou a resposta do beto; a caia não respondeu. */
  const revelada = rodada(q, { ana: true, beto: false });
  const validada = validar(revelada, "beto", true) as EstadoQuiz;

  test("uma resposta digitada recusada pelo app passa a valer ponto", () => {
    const v = visaoDoQuiz(validada, "beto");
    expect(v.acertaram).toEqual(["ana", "beto"]);
    expect(v.placar).toEqual([
      { pessoa: "ana", pontos: 1 },
      { pessoa: "beto", pontos: 1 },
    ]);
  });

  test("a validação pode ser desfeita", () => {
    const v = visaoDoQuiz(validar(validada, "beto", false) as EstadoQuiz, "beto");
    expect(v.acertaram).toEqual(["ana"]);
    expect(v.placar).toEqual([
      { pessoa: "ana", pontos: 1 },
      { pessoa: "beto", pontos: 0 },
    ]);
  });

  test("com a resposta revelada, todos veem o que cada um escreveu e quem aceitou", () => {
    expect(visaoDoQuiz(revelada, "ana").escritas).toEqual([
      { pessoa: "ana", resposta: "certo", certa: true, validada: false },
      { pessoa: "beto", resposta: "errado", certa: false, validada: false },
    ]);
    expect(visaoDoQuiz(validada, "ana").escritas?.[1]).toEqual({
      pessoa: "beto",
      resposta: "errado",
      certa: true,
      validada: true,
    });
  });

  test("antes de revelar ninguém vê o que os outros escreveram", () =>
    expect(visaoDoQuiz(responder(q, "ana", "certo") as EstadoQuiz, "beto").escritas).toBeNull());

  test("só se valida com a resposta revelada", () =>
    expect(validar(responder(q, "beto", "errado") as EstadoQuiz, "beto", true)).toBeNull());

  test("não se valida quem ficou em branco nem quem o app já aceitou", () => {
    expect(validar(revelada, "caia", true)).toBeNull();
    expect(validar(revelada, "ana", true)).toBeNull();
  });

  test("pergunta de mês ou de opções não tem validação nem lista de respostas", () => {
    const mes: Pergunta = { tipo: "mes", texto: "Quando?", imagem: null, opcoes: null, respostas: ["3"] };
    const r = revelar(responder(novaPartida([mes]) as EstadoQuiz, "beto", "4") as EstadoQuiz) as EstadoQuiz;
    expect(validar(r, "beto", true)).toBeNull();
    expect(visaoDoQuiz(r, "beto").escritas).toBeNull();
  });

  test("o ponto validado continua na próxima pergunta, que começa sem validações", () => {
    const proxima = avancar(validada) as EstadoQuiz;
    expect(visaoDoQuiz(proxima, "beto").placar).toContainEqual({ pessoa: "beto", pontos: 1 });
    const outra = rodada(proxima, { ana: true, beto: false });
    expect(visaoDoQuiz(outra, "beto").acertaram).toEqual(["ana"]);
  });

  test("validar pode criar um empate e fazer a partida continuar", () => {
    let e = jogar(q, 9, { ana: true, beto: true });
    e = rodada(avancar(e) as EstadoQuiz, { ana: true, beto: false });
    expect(visaoDoQuiz(e, "ana").ultima).toBe(true);
    const empatada = validar(e, "beto", true) as EstadoQuiz;
    expect(visaoDoQuiz(empatada, "ana").ultima).toBe(false);
    expect((avancar(empatada) as EstadoQuiz).etapa).toBe("pergunta");
  });

  test("a validação é gravada com a partida; fora do formato, a partida é descartada", () => {
    expect(lerPartida(JSON.parse(JSON.stringify(validada)))).toEqual(validada);
    expect(lerPartida({ ...validada, validadas: [["beto", 3]] })).toBeNull();
    expect(lerPartida({ ...validada, validadas: [] })).toBeNull();
    expect(lerPartida({ ...validada, validadas: undefined })).toBeNull();
  });
});

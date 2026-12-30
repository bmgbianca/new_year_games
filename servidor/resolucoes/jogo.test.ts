import { describe, expect, test } from "vitest";
import { RESOLUCOES_POR_PESSOA } from "../../compartilhado/resolucoes";
import {
  avancar,
  distribuir,
  escrever,
  lerJogo,
  novoJogo,
  palpitar,
  revelarSemEsperar,
  textosValidos,
  visaoDasResolucoes,
  type EstadoResolucoes,
} from "./jogo";

/** Um sorteio que se repete: os testes dão sempre o mesmo resultado. */
function semente(n: number): () => number {
  let s = n;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const tres = (quem: string) => [`${quem} 1`, `${quem} 2`, `${quem} 3`];

/** Todos escrevem as suas três resoluções. */
function escritas(pessoas: string[]): EstadoResolucoes {
  return pessoas.reduce((j, p) => escrever(j, p, tres(p)) as EstadoResolucoes, novoJogo());
}

/** Cada pessoa aposta: em quem escreveu de verdade (certo) ou em outra pessoa (errado). */
function apostar(j: EstadoResolucoes, pessoa: string, certo: boolean): EstadoResolucoes {
  const palpites: Record<string, string> = {};
  j.cartas.forEach((c, id) => {
    if (c.para !== pessoa) return;
    const outros = Object.keys(j.escritas).filter((p) => p !== pessoa && p !== c.autor);
    palpites[id] = certo ? c.autor : (outros[0] as string);
  });
  return palpitar(j, pessoa, palpites) as EstadoResolucoes;
}

const GENTE = ["ana", "beto", "caio", "duda"];

describe("escrever", () => {
  test("o jogo começa na etapa de escrever, sem nada entregue", () => {
    const v = visaoDasResolucoes(novoJogo(), "ana");
    expect(v).toMatchObject({ etapa: "escrever", escreveram: [], minhas: null, jogadores: [], recebidas: [] });
  });

  test("são três resoluções, com texto e até 120 letras cada", () => {
    expect(textosValidos(["  a  ", "b", "c"])).toEqual(["a", "b", "c"]);
    expect(textosValidos(["a", "b"])).toBeNull();
    expect(textosValidos(["a", "b", "c", "d"])).toBeNull();
    expect(textosValidos(["a", "   ", "c"])).toBeNull();
    expect(textosValidos(["a", "b", "x".repeat(121)])).toBeNull();
    expect(textosValidos(["a", "b", 3])).toBeNull();
    expect(textosValidos("abc")).toBeNull();
  });

  test("quem entrega vê as suas; os outros só sabem que ela entregou", () => {
    const j = escrever(novoJogo(), "ana", tres("ana")) as EstadoResolucoes;
    expect(visaoDasResolucoes(j, "ana")).toMatchObject({ escreveram: ["ana"], minhas: tres("ana") });
    expect(visaoDasResolucoes(j, "beto")).toMatchObject({ escreveram: ["ana"], minhas: null });
    expect(JSON.stringify(visaoDasResolucoes(j, "beto"))).not.toContain("ana 1");
  });

  test("dá para trocar o que escreveu até a distribuição", () => {
    const j = escrever(escritas(["ana"]), "ana", ["x", "y", "z"]) as EstadoResolucoes;
    expect(visaoDasResolucoes(j, "ana").minhas).toEqual(["x", "y", "z"]);
    expect(escrever(distribuir(escritas(GENTE), semente(1)) as EstadoResolucoes, "ana", ["x", "y", "z"])).toBeNull();
  });
});

describe("distribuir", () => {
  test("com uma pessoa só não há como distribuir", () => expect(distribuir(escritas(["ana"]), semente(1))).toBeNull());

  test("ninguém recebe as próprias, cada um recebe três e nenhuma se perde", () => {
    for (let n = 1; n <= 60; n++) {
      for (const gente of [GENTE, ["ana", "beto"], ["a", "b", "c", "d", "e", "f", "g"]]) {
        const j = distribuir(escritas(gente), semente(n)) as EstadoResolucoes;
        expect(j.etapa).toBe("adivinhar");
        expect(j.cartas.every((c) => c.autor !== c.para)).toBe(true);
        for (const p of gente) expect(j.cartas.filter((c) => c.para === p)).toHaveLength(RESOLUCOES_POR_PESSOA);
        expect(j.cartas.map((c) => c.texto).sort()).toEqual(gente.flatMap(tres).sort());
        expect([...j.ordem].sort((a, b) => a - b)).toEqual(j.cartas.map((_, i) => i));
      }
    }
  });

  test("mesmo com um sorteio teimoso a distribuição sai (e continua valendo as regras)", () => {
    const j = distribuir(escritas(GENTE), () => 0.999999) as EstadoResolucoes;
    expect(j.cartas.every((c) => c.autor !== c.para)).toBe(true);
    for (const p of GENTE) expect(j.cartas.filter((c) => c.para === p)).toHaveLength(RESOLUCOES_POR_PESSOA);
  });

  test("cada um vê as três que recebeu, sem saber de quem são", () => {
    const j = distribuir(escritas(GENTE), semente(7)) as EstadoResolucoes;
    const v = visaoDasResolucoes(j, "ana");
    expect(v.jogadores).toEqual(GENTE);
    expect(v.recebidas).toHaveLength(3);
    expect(v.recebidas.every((r) => !r.texto.startsWith("ana") && r.palpite === null)).toBe(true);
    expect(v.recebidas.map((r) => Object.keys(r).sort())).toEqual(v.recebidas.map(() => ["id", "palpite", "texto"]));
    expect(v.naMesa).toBeNull();
  });

  test("quem não escreveu fica de fora: não recebe nada", () => {
    const j = distribuir(escritas(GENTE), semente(7)) as EstadoResolucoes;
    expect(visaoDasResolucoes(j, "zeca").recebidas).toEqual([]);
    expect(visaoDasResolucoes(j, null).recebidas).toEqual([]);
  });
});

describe("palpitar", () => {
  const j = distribuir(escritas(GENTE), semente(3)) as EstadoResolucoes;

  test("a pessoa aposta em alguém para cada resolução que recebeu", () => {
    const depois = apostar(j, "ana", true);
    const v = visaoDasResolucoes(depois, "ana");
    expect(v.palpitaram).toEqual(["ana"]);
    expect(v.recebidas.every((r) => r.palpite !== null)).toBe(true);
    expect(depois.etapa).toBe("adivinhar");
  });

  test("precisa apostar em todas as suas, e só nas suas", () => {
    const minhas = j.cartas.map((c, id) => ({ c, id })).filter(({ c }) => c.para === "ana");
    const alheia = j.cartas.findIndex((c) => c.para !== "ana");
    const quase = Object.fromEntries(minhas.slice(1).map(({ id }) => [id, "beto"]));
    expect(palpitar(j, "ana", quase)).toBeNull();
    const todas = Object.fromEntries(minhas.map(({ id }) => [id, "beto"]));
    expect(palpitar(j, "ana", { ...todas, [alheia]: "beto" })).toBeNull();
    expect(palpitar(j, "ana", todas)).not.toBeNull();
  });

  test("não vale apostar em si mesma nem em quem não está jogando", () => {
    const minhas = j.cartas.map((_, id) => id).filter((id) => j.cartas[id]?.para === "ana");
    expect(palpitar(j, "ana", Object.fromEntries(minhas.map((id) => [id, "ana"])))).toBeNull();
    expect(palpitar(j, "ana", Object.fromEntries(minhas.map((id) => [id, "zeca"])))).toBeNull();
  });

  test("quem não está jogando não aposta, e fora da etapa também não", () => {
    expect(palpitar(j, "zeca", {})).toBeNull();
    expect(palpitar(escritas(GENTE), "ana", {})).toBeNull();
  });

  test("dá para trocar os palpites enquanto faltar alguém", () => {
    const depois = apostar(apostar(j, "ana", true), "ana", false);
    expect(depois.palpitaram).toEqual(["ana"]);
    expect(depois.cartas.filter((c) => c.para === "ana").every((c) => c.palpite !== c.autor)).toBe(true);
  });

  test("quando todos apostam, a revelação começa sozinha, com a primeira resolução fechada", () => {
    const todos = GENTE.reduce((e, p) => apostar(e, p, true), j);
    expect(todos.etapa).toBe("revelar");
    expect(visaoDasResolucoes(todos, "ana").naMesa).toMatchObject({ numero: 1, total: 12, aberta: false, autor: null });
  });

  test("quem conduz pode começar a revelação sem esperar: quem não apostou fica sem palpite", () => {
    const r = revelarSemEsperar(apostar(j, "ana", true)) as EstadoResolucoes;
    expect(r.etapa).toBe("revelar");
    expect(r.cartas.filter((c) => c.para === "beto").every((c) => c.palpite === null)).toBe(true);
    expect(revelarSemEsperar(r)).toBeNull();
  });
});

describe("revelar", () => {
  const apostado = ["ana", "beto", "caio"].reduce(
    (e, p) => apostar(e, p, p !== "caio"),
    distribuir(escritas(GENTE), semente(5)) as EstadoResolucoes,
  );
  /** Ana e Beto acertaram tudo, Caio errou tudo, Duda não apostou. */
  const fechada = revelarSemEsperar(apostado) as EstadoResolucoes;
  const carta = (j: EstadoResolucoes) => j.cartas[j.ordem[j.vez] as number];

  test("fechada: todos veem o texto, quem recebeu e o palpite, mas não quem escreveu", () => {
    const c = carta(fechada);
    const v = visaoDasResolucoes(fechada, "zeca").naMesa;
    expect(v).toEqual({
      numero: 1,
      total: 12,
      texto: c?.texto,
      para: c?.para,
      palpite: c?.palpite,
      aberta: false,
      autor: null,
      acertou: null,
      minha: false,
    });
  });

  test("só quem escreveu sabe que a resolução na mesa é sua", () => {
    const autor = carta(fechada)?.autor as string;
    expect(visaoDasResolucoes(fechada, autor).naMesa?.minha).toBe(true);
    expect(GENTE.filter((p) => visaoDasResolucoes(fechada, p).naMesa?.minha)).toEqual([autor]);
  });

  test("aberta: aparece quem escreveu e se o palpite estava certo", () => {
    const aberta = avancar(fechada) as EstadoResolucoes;
    const c = carta(aberta);
    expect(visaoDasResolucoes(aberta, "ana").naMesa).toMatchObject({
      numero: 1,
      aberta: true,
      autor: c?.autor,
      acertou: c?.palpite === c?.autor,
    });
  });

  test("depois de aberta vem a próxima, fechada", () => {
    const proxima = avancar(avancar(fechada) as EstadoResolucoes) as EstadoResolucoes;
    expect(visaoDasResolucoes(proxima, "ana").naMesa).toMatchObject({ numero: 2, aberta: false, autor: null });
  });

  test("o placar só conta o que já foi revelado e lista todos os jogadores", () => {
    expect(visaoDasResolucoes(fechada, "ana").placar.map((l) => l.pontos)).toEqual([0, 0, 0, 0]);
    expect(visaoDasResolucoes(fechada, "ana").placar.map((l) => l.pessoa).sort()).toEqual(GENTE);
    const aberta = avancar(fechada) as EstadoResolucoes;
    const c = carta(aberta);
    const esperado = c?.palpite === c?.autor ? 1 : 0;
    expect(visaoDasResolucoes(aberta, "ana").placar.reduce((s, l) => s + l.pontos, 0)).toBe(esperado);
  });

  test("depois da última aberta vem o resultado: um ponto por palpite certo", () => {
    let j = fechada;
    for (let i = 0; i < 12 * 2 - 1; i++) j = avancar(j) as EstadoResolucoes;
    expect(j.etapa).toBe("revelar");
    expect(visaoDasResolucoes(j, "ana").naMesa).toMatchObject({ numero: 12, aberta: true });
    const fim = avancar(j) as EstadoResolucoes;
    const v = visaoDasResolucoes(fim, "ana");
    expect(v.etapa).toBe("fim");
    expect(v.placar).toEqual([
      { pessoa: "ana", pontos: 3 },
      { pessoa: "beto", pontos: 3 },
      { pessoa: "caio", pontos: 0 },
      { pessoa: "duda", pontos: 0 },
    ]);
    expect(v.vencedores).toEqual(["ana", "beto"]);
    expect(avancar(fim)).toBeNull();
  });

  test("antes da revelação não há o que avançar", () => {
    expect(avancar(novoJogo())).toBeNull();
    expect(avancar(apostado)).toBeNull();
  });
});

describe("gravar e retomar", () => {
  const meio = avancar(
    revelarSemEsperar(apostar(distribuir(escritas(GENTE), semente(9)) as EstadoResolucoes, "ana", true)) as EstadoResolucoes,
  ) as EstadoResolucoes;

  test("o jogo volta igual do disco, em qualquer etapa", () => {
    for (const j of [novoJogo(), escritas(GENTE), distribuir(escritas(GENTE), semente(9)) as EstadoResolucoes, meio]) {
      expect(lerJogo(JSON.parse(JSON.stringify(j)))).toEqual(j);
    }
  });

  test("qualquer coisa fora do formato vira nenhum jogo", () => {
    expect(lerJogo(null)).toBeNull();
    expect(lerJogo({ ...meio, etapa: "outra" })).toBeNull();
    expect(lerJogo({ ...meio, vez: 99 })).toBeNull();
    expect(lerJogo({ ...meio, ordem: [0, 0, 1] })).toBeNull();
    expect(lerJogo({ ...meio, cartas: [{ autor: "ana", texto: 3, para: "beto", palpite: null }] })).toBeNull();
    expect(lerJogo({ ...meio, escritas: { ana: ["só uma"] } })).toBeNull();
    expect(lerJogo({ ...meio, aberta: "sim" })).toBeNull();
  });
});

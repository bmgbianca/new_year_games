import { describe, expect, test } from "vitest";
import type { Escritas } from "../../compartilhado/resolucoes";
import {
  avancar,
  comPrazo,
  escrever,
  escritasValidas,
  lerJogo,
  liberar,
  novoJogo,
  revelar,
  tempoEsgotado,
  visaoDasResolucoes,
  votar,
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

/** O que uma pessoa escreve: três resoluções, três desejos e uma palavra, todos com o nome dela. */
const doQue = (quem: string): Escritas => ({
  resolucoes: [`${quem} resolve 1`, `${quem} resolve 2`, `${quem} resolve 3`],
  desejos: [`${quem} deseja 1`, `${quem} deseja 2`, `${quem} deseja 3`],
  palavra: `palavra-${quem}`,
});

/** Todos entregam o que escreveram. */
function escritas(pessoas: string[]): EstadoResolucoes {
  return pessoas.reduce((j, p) => escrever(j, p, doQue(p)) as EstadoResolucoes, novoJogo());
}

const GENTE = ["ana", "beto", "caio", "duda"];
const liberado = (pessoas: string[] = GENTE, n = 7): EstadoResolucoes =>
  liberar(escritas(pessoas), semente(n)) as EstadoResolucoes;

/** A carta que está na mesa. */
const mesa = (j: EstadoResolucoes) => j.cartas[j.vez] as EstadoResolucoes["cartas"][number];

/** Todos os que podem votam na carta da mesa: `certos` acertam, os demais erram. */
function todosVotam(j: EstadoResolucoes, certos: string[]): EstadoResolucoes {
  const carta = mesa(j);
  const gente = Object.keys(j.escritas);
  let atual = j;
  for (const p of gente) {
    if (carta.autores.includes(p)) continue;
    // Com duas pessoas só, não há como errar: a única opção é quem escreveu.
    const errado = gente.find((q) => q !== p && !carta.autores.includes(q)) ?? (carta.autores[0] as string);
    atual = votar(atual, p, certos.includes(p) ? (carta.autores[0] as string) : errado) as EstadoResolucoes;
  }
  return atual;
}

describe("escrever", () => {
  test("o jogo começa na etapa de escrever, sem nada entregue", () => {
    const v = visaoDasResolucoes(novoJogo(), "ana", 0);
    expect(v).toMatchObject({ etapa: "escrever", escreveram: [], minhas: null, jogadores: [], naMesa: null });
  });

  test("são três resoluções, três desejos e uma palavra, sem espaço sobrando", () => {
    expect(
      escritasValidas({ resolucoes: ["  a  ", "b", "c"], desejos: ["d", " e", "f "], palavra: "  coragem " }),
    ).toEqual({ resolucoes: ["a", "b", "c"], desejos: ["d", "e", "f"], palavra: "coragem" });
  });

  test("resoluções e desejos: nem a mais, nem a menos, nem vazios, nem com mais de 120 letras", () => {
    const base = doQue("ana");
    expect(escritasValidas({ ...base, resolucoes: ["a", "b"] })).toBeNull();
    expect(escritasValidas({ ...base, resolucoes: ["a", "b", "c", "d"] })).toBeNull();
    expect(escritasValidas({ ...base, desejos: ["a", "   ", "c"] })).toBeNull();
    expect(escritasValidas({ ...base, desejos: ["a", "b", "x".repeat(121)] })).toBeNull();
    expect(escritasValidas({ ...base, desejos: ["a", "b", "x".repeat(120)] })).not.toBeNull();
    expect(escritasValidas({ ...base, resolucoes: ["a", "b", 3] })).toBeNull();
    expect(escritasValidas({ ...base, resolucoes: "abc" })).toBeNull();
    expect(escritasValidas(["a", "b", "c"])).toBeNull();
    expect(escritasValidas(null)).toBeNull();
  });

  test("a palavra regente é uma só: sem espaços, com até 30 letras", () => {
    const base = doQue("ana");
    expect(escritasValidas({ ...base, palavra: "bem-estar" })?.palavra).toBe("bem-estar");
    expect(escritasValidas({ ...base, palavra: "duas palavras" })).toBeNull();
    expect(escritasValidas({ ...base, palavra: "duas\tpalavras" })).toBeNull();
    expect(escritasValidas({ ...base, palavra: "   " })).toBeNull();
    expect(escritasValidas({ ...base, palavra: "x".repeat(31) })).toBeNull();
    expect(escritasValidas({ ...base, palavra: 7 })).toBeNull();
    expect(escritasValidas({ resolucoes: base.resolucoes, desejos: base.desejos })).toBeNull();
  });

  test("quem entrega aparece na contagem e vê o que escreveu; os outros não veem", () => {
    const j = escrever(novoJogo(), "ana", doQue("ana")) as EstadoResolucoes;
    expect(visaoDasResolucoes(j, "ana", 0)).toMatchObject({ escreveram: ["ana"], minhas: doQue("ana") });
    expect(visaoDasResolucoes(j, "beto", 0)).toMatchObject({ escreveram: ["ana"], minhas: null });
    expect(JSON.stringify(visaoDasResolucoes(j, "beto", 0))).not.toContain("ana resolve");
  });

  test("dá para trocar o que escreveu enquanto a votação não foi liberada", () => {
    const j = escrever(escritas(["ana"]), "ana", { ...doQue("ana"), palavra: "outra" }) as EstadoResolucoes;
    expect(visaoDasResolucoes(j, "ana", 0).minhas?.palavra).toBe("outra");
    expect(visaoDasResolucoes(j, "ana", 0).escreveram).toEqual(["ana"]);
    expect(escrever(liberado(), "ana", doQue("ana"))).toBeNull();
  });

  test("o que não está no formato é recusado", () => {
    expect(escrever(novoJogo(), "ana", { ...doQue("ana"), palavra: "duas palavras" })).toBeNull();
  });
});

describe("liberar a votação", () => {
  test("precisa de pelo menos duas pessoas com tudo entregue", () => {
    expect(liberar(novoJogo(), semente(1))).toBeNull();
    expect(liberar(escritas(["ana"]), semente(1))).toBeNull();
    expect(liberar(escritas(["ana", "beto"]), semente(1))).not.toBeNull();
  });

  test("só se libera uma vez", () => {
    expect(liberar(liberado(), semente(2))).toBeNull();
  });

  test("vira uma carta por frase: primeiro todas as resoluções, depois os desejos, depois as palavras", () => {
    for (let n = 1; n <= 20; n++) {
      const j = liberado(GENTE, n);
      expect(j.cartas.map((c) => c.tipo)).toEqual([
        ...Array<string>(12).fill("resolucao"),
        ...Array<string>(12).fill("desejo"),
        ...Array<string>(4).fill("palavra"),
      ]);
      expect(j.cartas.map((c) => c.texto).sort()).toEqual(
        GENTE.flatMap((p) => [...doQue(p).resolucoes, ...doQue(p).desejos, doQue(p).palavra]).sort(),
      );
      for (const c of j.cartas) expect(c.texto.startsWith(c.autores[0] as string) || c.texto === `palavra-${c.autores[0]}`).toBe(true);
    }
  });

  test("a ordem dentro de cada grupo é sorteada: não entrega quem escreveu", () => {
    const ordens = new Set<string>();
    for (let n = 1; n <= 20; n++) ordens.add(liberado(GENTE, n).cartas.slice(0, 12).map((c) => c.autores[0]).join(","));
    expect(ordens.size).toBeGreaterThan(10);
  });

  test("começa com a primeira carta aberta para votar, sem voto nenhum", () => {
    const j = liberado();
    expect(j).toMatchObject({ etapa: "votar", vez: 0 });
    expect(mesa(j).votos).toEqual({});
  });

  test("frases iguais do mesmo tipo viram uma carta só, com todos os autores", () => {
    let j = escritas(GENTE);
    j = escrever(j, "ana", { ...doQue("ana"), palavra: "Saúde" }) as EstadoResolucoes;
    j = escrever(j, "beto", { ...doQue("beto"), palavra: "saude" }) as EstadoResolucoes;
    j = escrever(j, "caio", { ...doQue("caio"), desejos: ["Viajar muito!", "caio deseja 2", "caio deseja 3"] }) as EstadoResolucoes;
    j = escrever(j, "duda", { ...doQue("duda"), desejos: ["duda deseja 1", "viajar  muito", "duda deseja 3"] }) as EstadoResolucoes;
    const cartas = (liberar(j, semente(3)) as EstadoResolucoes).cartas;
    expect(cartas).toHaveLength(12 + 11 + 3);
    expect(cartas.find((c) => c.tipo === "palavra" && c.autores.length === 2)?.autores.sort()).toEqual(["ana", "beto"]);
    expect(cartas.find((c) => c.tipo === "desejo" && c.autores.length === 2)?.autores.sort()).toEqual(["caio", "duda"]);
  });

  test("a mesma frase como resolução e como desejo são duas cartas", () => {
    let j = escritas(["ana", "beto"]);
    j = escrever(j, "ana", { ...doQue("ana"), resolucoes: ["viajar", "ana resolve 2", "ana resolve 3"] }) as EstadoResolucoes;
    j = escrever(j, "beto", { ...doQue("beto"), desejos: ["viajar", "beto deseja 2", "beto deseja 3"] }) as EstadoResolucoes;
    expect((liberar(j, semente(3)) as EstadoResolucoes).cartas).toHaveLength(14);
  });
});

describe("votar", () => {
  test("cada um vota em quem acha que escreveu; dá para trocar enquanto a votação está aberta", () => {
    const j = liberado();
    const autor = mesa(j).autores[0] as string;
    const [a, b] = GENTE.filter((p) => p !== autor) as [string, string, string];
    let v = votar(j, a, b) as EstadoResolucoes;
    expect(mesa(v).votos).toEqual({ [a]: b });
    v = votar(v, a, autor) as EstadoResolucoes;
    expect(mesa(v).votos).toEqual({ [a]: autor });
    expect(v.etapa).toBe("votar");
  });

  test("quem escreveu a carta da mesa não vota nela", () => {
    const j = liberado();
    const autor = mesa(j).autores[0] as string;
    expect(votar(j, autor, GENTE.find((p) => p !== autor) as string)).toBeNull();
  });

  test("não vale votar em si, em quem não joga, sendo de fora, nem fora da votação", () => {
    const j = liberado();
    const autor = mesa(j).autores[0] as string;
    const a = GENTE.find((p) => p !== autor) as string;
    expect(votar(j, a, a)).toBeNull();
    expect(votar(j, a, "zeca")).toBeNull();
    expect(votar(j, "zeca", autor)).toBeNull();
    expect(votar(escritas(GENTE), a, autor)).toBeNull();
    expect(votar(todosVotam(j, []), a, autor)).toBeNull();
  });

  test("quando todos os que podem já votaram, o autor aparece na hora", () => {
    const j = liberado();
    const autor = mesa(j).autores[0] as string;
    const [a, b, c] = GENTE.filter((p) => p !== autor) as [string, string, string];
    let v = votar(votar(j, a, autor) as EstadoResolucoes, b, autor) as EstadoResolucoes;
    expect(v.etapa).toBe("votar");
    v = votar(v, c, a) as EstadoResolucoes;
    expect(v).toMatchObject({ etapa: "revelar", prazo: null });
  });

  test("o tempo: a votação ganha um prazo, e vencido o prazo o autor aparece mesmo sem votos", () => {
    const j = comPrazo(liberado(), 1_000, 15_000);
    expect(j.prazo).toBe(16_000);
    expect(tempoEsgotado(j, 15_999)).toBe(false);
    expect(tempoEsgotado(j, 16_000)).toBe(true);
    expect(visaoDasResolucoes(j, "ana", 6_000).naMesa?.restaMs).toBe(10_000);
    const fechada = revelar(j) as EstadoResolucoes;
    expect(fechada).toMatchObject({ etapa: "revelar", prazo: null });
    expect(tempoEsgotado(fechada, 99_000)).toBe(false);
    expect(comPrazo(fechada, 1_000, 15_000).prazo).toBeNull();
    expect(revelar(fechada)).toBeNull();
  });

  test("com a carta revelada, quem conduz passa para a próxima; depois da última vem o resultado", () => {
    let j = liberado(["ana", "beto"]);
    expect(avancar(j)).toBeNull();
    for (let i = 0; i < 14; i++) {
      expect(j).toMatchObject({ etapa: "votar", vez: i });
      j = todosVotam(j, []);
      expect(j.etapa).toBe("revelar");
      j = avancar(j) as EstadoResolucoes;
    }
    expect(j.etapa).toBe("fim");
    expect(avancar(j)).toBeNull();
  });

  test("uma carta que todo mundo escreveu não tem quem vote: já aparece revelada", () => {
    let j = escritas(["ana", "beto"]);
    j = escrever(j, "beto", { ...doQue("beto"), palavra: "palavra-ana" }) as EstadoResolucoes;
    j = liberar(j, semente(5)) as EstadoResolucoes;
    while (j.vez < j.cartas.length - 1) j = avancar(todosVotam(j, [])) as EstadoResolucoes;
    expect(mesa(j).autores.sort()).toEqual(["ana", "beto"]);
    expect(j.etapa).toBe("revelar");
  });
});

describe("o que cada celular vê", () => {
  test("durante a votação: a frase, o tipo, quem já votou e o próprio voto; nunca o autor", () => {
    const j = comPrazo(liberado(), 0, 15_000);
    const autor = mesa(j).autores[0] as string;
    const [a, b] = GENTE.filter((p) => p !== autor) as [string, string, string];
    const v = votar(j, a, b) as EstadoResolucoes;
    const doA = visaoDasResolucoes(v, a, 0);
    expect(doA.jogadores).toEqual(GENTE);
    expect(doA.naMesa).toMatchObject({
      numero: 1,
      total: 28,
      tipo: "resolucao",
      texto: mesa(j).texto,
      minha: false,
      votaram: [a],
      meuVoto: b,
      autores: null,
      acertaram: null,
      votos: null,
    });
    expect(visaoDasResolucoes(v, b, 0).naMesa).toMatchObject({ meuVoto: null, minha: false });
    expect(visaoDasResolucoes(v, autor, 0).naMesa).toMatchObject({ meuVoto: null, minha: true });
  });

  test("o que vai para o celular de quem vota não diz de quem é a carta, nem em quem os outros votaram", () => {
    const j = liberado();
    const autor = mesa(j).autores[0] as string;
    const [a, b] = GENTE.filter((p) => p !== autor) as [string, string, string];
    const v = votar(j, a, autor) as EstadoResolucoes;
    const doB = visaoDasResolucoes(v, b, 0);
    expect(doB.naMesa).not.toBeNull();
    const semTexto = JSON.stringify({ ...doB, naMesa: { ...doB.naMesa, texto: "", votaram: [] }, jogadores: [], escreveram: [], placar: [] });
    expect(semTexto).not.toContain(autor);
  });

  test("revelada: quem escreveu, quem acertou e o voto de cada um", () => {
    const j = liberado();
    const autor = mesa(j).autores[0] as string;
    const [a, b, c] = GENTE.filter((p) => p !== autor) as [string, string, string];
    const v = todosVotam(j, [a, c]);
    const visao = visaoDasResolucoes(v, b, 0);
    expect(visao.etapa).toBe("revelar");
    expect(visao.naMesa).toMatchObject({ autores: [autor], restaMs: null });
    expect(visao.naMesa?.acertaram?.sort()).toEqual([a, c].sort());
    expect(visao.naMesa?.votos).toHaveLength(3);
    expect(visao.naMesa?.votos).toContainEqual({ pessoa: a, em: autor });
  });

  test("cada voto certo vale um ponto, e só conta carta já revelada", () => {
    let j = liberado(["ana", "beto", "caio"]);
    const pontos = (e: EstadoResolucoes) => Object.fromEntries(visaoDasResolucoes(e, "ana", 0).placar.map((l) => [l.pessoa, l.pontos]));
    expect(pontos(j)).toEqual({ ana: 0, beto: 0, caio: 0 });
    const autor = mesa(j).autores[0] as string;
    const [a, b] = ["ana", "beto", "caio"].filter((p) => p !== autor) as [string, string];
    j = votar(j, a, autor) as EstadoResolucoes;
    expect(pontos(j)[a]).toBe(0);
    j = votar(j, b, a) as EstadoResolucoes;
    expect(pontos(j)).toEqual({ [autor]: 0, [a]: 1, [b]: 0 });
    expect(visaoDasResolucoes(j, "ana", 0).placar[0]?.pessoa).toBe(a);
  });

  test("numa carta com mais de um autor, votar em qualquer um deles é acertar", () => {
    let j = escritas(GENTE);
    j = escrever(j, "beto", { ...doQue("beto"), palavra: "palavra-ana" }) as EstadoResolucoes;
    j = liberar(j, semente(5)) as EstadoResolucoes;
    while (mesa(j).autores.length < 2) j = avancar(todosVotam(j, [])) as EstadoResolucoes;
    const antes = Object.fromEntries(visaoDasResolucoes(j, "ana", 0).placar.map((l) => [l.pessoa, l.pontos]));
    j = votar(votar(j, "caio", "ana") as EstadoResolucoes, "duda", "beto") as EstadoResolucoes;
    expect(j.etapa).toBe("revelar");
    const v = visaoDasResolucoes(j, "ana", 0);
    expect(v.naMesa?.acertaram?.sort()).toEqual(["caio", "duda"]);
    const depois = Object.fromEntries(v.placar.map((l) => [l.pessoa, l.pontos]));
    expect((depois.caio ?? 0) - (antes.caio ?? 0)).toBe(1);
    expect((depois.duda ?? 0) - (antes.duda ?? 0)).toBe(1);
  });

  test("no fim: ganha quem acertou mais, empate divide, e sem acerto ninguém ganha", () => {
    const jogar = (certos: string[]) => {
      let j = liberado(["ana", "beto", "caio"]);
      while (j.etapa !== "fim") j = avancar(todosVotam(j, certos)) as EstadoResolucoes;
      return visaoDasResolucoes(j, "ana", 0);
    };
    expect(jogar(["ana"])).toMatchObject({ etapa: "fim", vencedores: ["ana"], naMesa: null });
    expect(jogar(["ana", "beto"]).vencedores?.sort()).toEqual(["ana", "beto"]);
    expect(jogar([]).vencedores).toEqual([]);
    expect(jogar(["ana"]).placar[0]).toEqual({ pessoa: "ana", pontos: 14 });
  });

  test("antes do fim não há vencedores", () => {
    expect(visaoDasResolucoes(liberado(), "ana", 0).vencedores).toBeNull();
  });

  test("quem não escreveu fica de fora: vê a carta, mas não vota", () => {
    const j = liberado(["ana", "beto"]);
    const v = visaoDasResolucoes(j, "zeca", 0);
    expect(v.jogadores).toEqual(["ana", "beto"]);
    expect(v.naMesa).toMatchObject({ minha: false, meuVoto: null });
    expect(votar(j, "zeca", "ana")).toBeNull();
  });
});

describe("guardar e retomar", () => {
  test("um jogo gravado volta igual, em qualquer etapa", () => {
    const etapas = [
      novoJogo(),
      escritas(GENTE),
      comPrazo(liberado(), 5, 15_000),
      todosVotam(liberado(), ["ana"]),
      avancar(todosVotam(liberado(), ["ana"])) as EstadoResolucoes,
    ];
    for (const j of etapas) expect(lerJogo(JSON.parse(JSON.stringify(j)))).toEqual(j);
  });

  test("o que não tem o formato do jogo vira nenhum jogo", () => {
    const j = todosVotam(liberado(), ["ana"]);
    expect(lerJogo(null)).toBeNull();
    expect(lerJogo("jogo")).toBeNull();
    expect(lerJogo({ ...j, etapa: "adivinhar" })).toBeNull();
    expect(lerJogo({ ...j, vez: 99 })).toBeNull();
    expect(lerJogo({ ...j, prazo: "já" })).toBeNull();
    expect(lerJogo({ ...j, cartas: j.cartas.slice(1) })).toBeNull();
    expect(lerJogo({ ...j, cartas: [{ ...j.cartas[0], autores: ["zeca"] }, ...j.cartas.slice(1)] })).toBeNull();
    expect(lerJogo({ ...j, cartas: [{ ...j.cartas[0], votos: { zeca: "ana" } }, ...j.cartas.slice(1)] })).toBeNull();
    expect(lerJogo({ ...j, cartas: [{ ...j.cartas[0], tipo: "promessa" }, ...j.cartas.slice(1)] })).toBeNull();
    expect(lerJogo({ ...j, escritas: { ana: ["a", "b", "c"] } })).toBeNull();
  });

  test("um jogo da versão antiga (só três resoluções por pessoa) é descartado", () => {
    expect(
      lerJogo({
        etapa: "escrever",
        escritas: { ana: ["a", "b", "c"] },
        cartas: [],
        palpitaram: [],
        ordem: [],
        vez: 0,
        aberta: false,
      }),
    ).toBeNull();
  });
});

import { describe, expect, test } from "vitest";
import { CARTAS, type CartaId } from "../../compartilhado/leilao";
import {
  avancar,
  comPrazo,
  darLance,
  lerLeilao,
  novoLeilao,
  resultado,
  revelar,
  tempoEsgotado,
  todosDeramLance,
  vencedores,
  visaoDoLeilao,
  type EstadoLeilao,
} from "./jogo";

const TRES = ["ana", "beto", "caio"];
/** Sorteio que sempre escolhe o primeiro. */
const primeiro = () => 0;
/** Sorteio que sempre escolhe o último. */
const ultimo = () => 0.999;

/** Um leilão de três pessoas com as cartas numa ordem escolhida (as que faltam vêm depois, na ordem do catálogo). */
function leilao(primeiras: CartaId[], jogadores = TRES): EstadoLeilao {
  const novo = novoLeilao(jogadores, primeiro);
  if (novo === null) throw new Error("o leilão de teste não começou");
  const resto = CARTAS.map((c) => c.id).filter((id) => !primeiras.includes(id));
  return { ...novo, ordem: [...primeiras, ...resto] };
}

/** Cada pessoa dá o lance indicado (quem não aparece fica sem lance). */
function comLances(j: EstadoLeilao, lances: Record<string, number>): EstadoLeilao {
  return Object.entries(lances).reduce((atual, [pessoa, valor]) => {
    const r = darLance(atual, pessoa, valor);
    if (r === null) throw new Error(`o lance de ${pessoa} (${valor}) foi recusado`);
    return r;
  }, j);
}

function revelado(j: EstadoLeilao, lances: Record<string, number>, aleatorio = primeiro): EstadoLeilao {
  const r = revelar(comLances(j, lances), aleatorio);
  if (r === null) throw new Error("não revelou");
  return r;
}

const seguinte = (j: EstadoLeilao): EstadoLeilao => {
  const r = avancar(j);
  if (r === null) throw new Error("não avançou");
  return r;
};

describe("começar", () => {
  test("com menos de duas pessoas não há leilão", () => {
    expect(novoLeilao([], primeiro)).toBeNull();
    expect(novoLeilao(["ana"], primeiro)).toBeNull();
  });

  test("todo mundo começa com mil reais, e as doze cartas saem numa ordem sorteada", () => {
    const j = novoLeilao(TRES, Math.random) as EstadoLeilao;
    expect(j.saldos).toEqual({ ana: 1000, beto: 1000, caio: 1000 });
    expect(j).toMatchObject({ etapa: "lance", vez: 0, jogadores: TRES });
    expect([...j.ordem].sort()).toEqual(CARTAS.map((c) => c.id).sort());
  });
});

describe("dar lance", () => {
  const j = leilao(["ondas"]);

  test("o lance fica guardado, e dá para trocar enquanto a carta está aberta", () => {
    const um = comLances(j, { ana: 100 });
    expect(um.rodadas[0]?.lances).toEqual({ ana: 100 });
    expect(comLances(um, { ana: 30 }).rodadas[0]?.lances).toEqual({ ana: 30 });
  });

  test("só valem reais inteiros, de zero até o saldo, e só de quem está jogando", () => {
    expect(darLance(j, "ana", 0)).not.toBeNull();
    expect(darLance(j, "ana", 1000)).not.toBeNull();
    expect(darLance(j, "ana", 1001)).toBeNull();
    expect(darLance(j, "ana", -1)).toBeNull();
    expect(darLance(j, "ana", 10.5)).toBeNull();
    expect(darLance(j, "ana", Number.NaN)).toBeNull();
    expect(darLance(j, "zeca", 10)).toBeNull();
  });

  test("com os lances revelados não entra mais lance", () =>
    expect(darLance(revelado(j, { ana: 10 }), "beto", 20)).toBeNull());

  test("todos deram lance? só conta quem está jogando e presente", () => {
    const dois = comLances(j, { ana: 10, beto: 20 });
    expect(todosDeramLance(dois, TRES)).toBe(false);
    expect(todosDeramLance(dois, ["ana", "beto"])).toBe(true);
    expect(todosDeramLance(dois, ["ana", "beto", "dora"])).toBe(true);
    expect(todosDeramLance(dois, [])).toBe(false);
  });
});

describe("carta de sorte: o maior lance leva e paga", () => {
  const j = leilao(["ondas", "roma"]);

  test("quem ofereceu mais fica com a carta e tem o lance debitado; os outros não pagam nada", () => {
    const r = revelado(j, { ana: 100, beto: 300, caio: 50 });
    expect(r.etapa).toBe("revelar");
    expect(r.rodadas[0]).toMatchObject({ dono: "beto", sorteio: false, pagos: { beto: 300 } });
    expect(r.saldos).toEqual({ ana: 1000, beto: 700, caio: 1000 });
  });

  test("empate no maior lance: o sorteio decide, e só quem levou paga", () => {
    const a = revelado(j, { ana: 200, beto: 200, caio: 10 }, primeiro);
    expect(a.rodadas[0]).toMatchObject({ dono: "ana", sorteio: true });
    expect(a.saldos).toEqual({ ana: 800, beto: 1000, caio: 1000 });
    expect(revelado(j, { ana: 200, beto: 200, caio: 10 }, ultimo).rodadas[0]?.dono).toBe("beto");
  });

  test("se ninguém oferece nada, a carta fica sem dono", () => {
    const r = revelado(j, { ana: 0 });
    expect(r.rodadas[0]).toMatchObject({ dono: null, sorteio: false, pagos: {} });
    expect(r.saldos).toEqual({ ana: 1000, beto: 1000, caio: 1000 });
  });

  test("na carta seguinte, o lance vai só até o que sobrou do saldo", () => {
    const segunda = seguinte(revelado(j, { beto: 300 }));
    expect(segunda).toMatchObject({ etapa: "lance", vez: 1 });
    expect(segunda.rodadas[1]?.lances).toEqual({});
    expect(darLance(segunda, "beto", 701)).toBeNull();
    expect(darLance(segunda, "beto", 700)).not.toBeNull();
  });
});

describe("carta de azar: o menor lance fica com ela, e quem escapa paga", () => {
  const j = leilao(["onda-cortada"]);

  test("quem ofereceu menos fica com a carta sem pagar; os outros pagam o que ofereceram", () => {
    const r = revelado(j, { ana: 100, beto: 20, caio: 60 });
    expect(r.rodadas[0]).toMatchObject({ dono: "beto", sorteio: false, pagos: { ana: 100, caio: 60 } });
    expect(r.saldos).toEqual({ ana: 900, beto: 1000, caio: 940 });
  });

  test("quem não dá lance conta como zero, e por isso fica com a carta", () => {
    const r = revelado(j, { ana: 100, caio: 60 });
    expect(r.rodadas[0]?.dono).toBe("beto");
    expect(r.saldos).toEqual({ ana: 900, beto: 1000, caio: 940 });
  });

  test("empate no menor lance: o sorteio decide, e quem empatou mas escapou paga o lance", () => {
    const r = revelado(j, { ana: 30, beto: 30, caio: 90 }, ultimo);
    expect(r.rodadas[0]).toMatchObject({ dono: "beto", sorteio: true, pagos: { ana: 30, caio: 90 } });
    expect(r.saldos).toEqual({ ana: 970, beto: 1000, caio: 910 });
  });
});

describe("andamento", () => {
  test("só se revela com a carta aberta, e só se avança com ela revelada", () => {
    const j = leilao(["ondas"]);
    expect(avancar(j)).toBeNull();
    const r = revelado(j, {});
    expect(revelar(r, primeiro)).toBeNull();
  });

  test("depois da décima segunda carta vem o resultado", () => {
    let j = leilao(["ondas"]);
    for (let i = 0; i < 11; i++) j = seguinte(revelado(j, {}));
    expect(j).toMatchObject({ etapa: "lance", vez: 11 });
    const fim = seguinte(revelado(j, {}));
    expect(fim.etapa).toBe("fim");
    expect(avancar(fim)).toBeNull();
  });

  test("a carta aberta tem prazo; revelada, não tem mais", () => {
    const j = comPrazo(leilao(["ondas"]), 1_000, 30_000);
    expect(j.prazo).toBe(31_000);
    expect(tempoEsgotado(j, 30_999)).toBe(false);
    expect(tempoEsgotado(j, 31_000)).toBe(true);
    const r = revelado(j, {});
    expect(r.prazo).toBeNull();
    expect(tempoEsgotado(r, 99_000)).toBe(false);
    expect(comPrazo(r, 1_000, 30_000).prazo).toBeNull();
  });
});

describe("resultado", () => {
  /** Joga as cartas dadas (uma lista de lances por carta) e pula as outras sem lance até o fim. */
  function ateOFim(primeiras: CartaId[], lancesPorCarta: Record<string, number>[], jogadores = TRES): EstadoLeilao {
    let j = leilao(primeiras, jogadores);
    // Sem lance nenhum, as cartas de azar empatam em zero: aqui o sorteio as dá sempre à última pessoa.
    for (let i = 0; i < 12; i++) j = seguinte(revelado(j, lancesPorCarta[i] ?? {}, ultimo));
    return j;
  }

  test("quem termina com menos dinheiro está fora, mesmo com mais pontos; ganha quem tem mais pontos entre os outros", () => {
    // Ana gasta 600 nas ondas (100 pontos); Beto gasta 100 na romã (75); Caio gasta 50 nas uvas (25)
    // e ainda fica com as duas cartas de azar (-75).
    const fim = ateOFim(["ondas", "roma", "uvas"], [{ ana: 600 }, { beto: 100 }, { caio: 50 }]);
    const { linhas, vencedores: quem } = resultado(fim);
    expect(quem).toEqual(["beto"]);
    expect(vencedores(fim)).toEqual(["beto"]);
    expect(linhas).toEqual([
      { pessoa: "beto", saldo: 900, pontos: 75, cartas: ["roma"], eliminada: false },
      { pessoa: "caio", saldo: 950, pontos: -50, cartas: ["uvas", "onda-cortada", "nota-falsa"], eliminada: false },
      { pessoa: "ana", saldo: 400, pontos: 100, cartas: ["ondas"], eliminada: true },
    ]);
  });

  test("as cartas de azar tiram pontos de quem ficou com elas", () => {
    const fim = ateOFim(["roma", "onda-cortada"], [{ ana: 10 }, { ana: 0, beto: 5, caio: 5 }]);
    expect(resultado(fim).linhas.find((l) => l.pessoa === "ana")).toMatchObject({ pontos: 25, cartas: ["roma", "onda-cortada"] });
  });

  test("empate no menor saldo: todos os mais pobres estão fora", () => {
    const fim = ateOFim(["ondas", "roma"], [{ ana: 300 }, { beto: 300 }]);
    const { linhas, vencedores: quem } = resultado(fim);
    expect(linhas.filter((l) => l.eliminada).map((l) => l.pessoa).sort()).toEqual(["ana", "beto"]);
    expect(quem).toEqual(["caio"]);
  });

  test("se todo mundo termina com o mesmo dinheiro, ninguém é eliminado", () => {
    const fim = ateOFim(["ondas"], [{ ana: 0, beto: 0, caio: 0 }]);
    expect(resultado(fim).linhas.every((l) => !l.eliminada)).toBe(true);
  });

  test("empate em pontos: ganha quem tem mais dinheiro; empate nos dois: dividem a vitória", () => {
    // Quatro pessoas: Dora é a mais pobre. Ana e Beto ficam com 50 pontos cada.
    const QUATRO = [...TRES, "dora"];
    const desigual = ateOFim(["louro", "ervas", "ondas"], [{ ana: 100 }, { beto: 200 }, { dora: 900 }], QUATRO);
    expect(resultado(desigual).vencedores).toEqual(["ana"]);
    const igual = ateOFim(["louro", "ervas", "ondas"], [{ ana: 100 }, { beto: 100 }, { dora: 900 }], QUATRO);
    expect(resultado(igual).vencedores).toEqual(["ana", "beto"]);
  });
});

describe("o que cada celular vê", () => {
  const j = comPrazo(leilao(["ondas", "roma"]), 1_000, 30_000);
  const comDois = comLances(j, { ana: 123, beto: 456 });

  test("com a carta aberta: a carta, o tempo, quem já deu lance e só o próprio lance e saldo", () => {
    const v = visaoDoLeilao(comDois, "ana", 11_000);
    expect(v).toMatchObject({
      etapa: "lance",
      rodada: 1,
      total: 12,
      jogadores: TRES,
      carta: "ondas",
      restaMs: 20_000,
      deramLance: ["ana", "beto"],
      meuLance: 123,
      meuSaldo: 1000,
      minhasCartas: [],
      arremate: null,
      final: null,
      vencedores: null,
    });
    expect(JSON.stringify(v)).not.toContain("456");
    expect(JSON.stringify(v)).not.toContain("roma");
  });

  test("quem só assiste não tem saldo nem lance, e não vê o de ninguém", () => {
    const v = visaoDoLeilao(comDois, "dora", 11_000);
    expect(v).toMatchObject({ meuLance: null, meuSaldo: null, minhasCartas: [] });
    expect(JSON.stringify(v)).not.toContain("123");
    expect(JSON.stringify(visaoDoLeilao(comDois, null, 11_000))).not.toContain("456");
  });

  test("revelada: os lances de todos, do maior para o menor, quem levou e quanto cada um pagou", () => {
    const r = revelar(comDois, primeiro) as EstadoLeilao;
    const v = visaoDoLeilao(r, "ana", 40_000);
    expect(v).toMatchObject({ etapa: "revelar", restaMs: null, meuSaldo: 1000, minhasCartas: [] });
    expect(v.arremate).toEqual({
      dono: "beto",
      sorteio: false,
      lances: [
        { pessoa: "beto", valor: 456, emBranco: false, pagou: 456 },
        { pessoa: "ana", valor: 123, emBranco: false, pagou: 0 },
        { pessoa: "caio", valor: 0, emBranco: true, pagou: 0 },
      ],
    });
    expect(visaoDoLeilao(r, "beto", 40_000)).toMatchObject({ meuSaldo: 544, minhasCartas: ["ondas"] });
  });

  test("na carta seguinte, as cartas e o saldo de cada um continuam só com o dono", () => {
    const segunda = seguinte(revelar(comDois, primeiro) as EstadoLeilao);
    expect(visaoDoLeilao(segunda, "beto", 0)).toMatchObject({ rodada: 2, carta: "roma", minhasCartas: ["ondas"], meuSaldo: 544, arremate: null });
    const daAna = visaoDoLeilao(segunda, "ana", 0);
    expect(daAna).toMatchObject({ minhasCartas: [], meuSaldo: 1000, deramLance: [], meuLance: null });
    expect(JSON.stringify(daAna)).not.toContain("544");
    expect(JSON.stringify(daAna)).not.toContain("ondas");
  });

  test("no resultado aparece tudo: dinheiro, pontos e cartas de cada um, e quem ganhou", () => {
    let fim = leilao(["ondas"]);
    for (let i = 0; i < 12; i++) fim = seguinte(revelado(fim, i === 0 ? { ana: 10 } : {}));
    const v = visaoDoLeilao(fim, "caio", 0);
    expect(v).toMatchObject({ etapa: "fim", carta: null, arremate: null, restaMs: null });
    expect(v.final).toEqual(resultado(fim).linhas);
    expect(v.vencedores).toEqual(resultado(fim).vencedores);
  });
});

describe("guardar e retomar", () => {
  test("um leilão gravado volta igual", () => {
    const j = seguinte(revelado(comPrazo(leilao(["ondas", "onda-cortada"]), 0, 30_000), { ana: 100, beto: 7 }));
    const comLance = comPrazo(comLances(j, { caio: 3 }), 5_000, 30_000);
    expect(lerLeilao(JSON.parse(JSON.stringify(comLance)))).toEqual(comLance);
  });

  test("qualquer coisa fora do formato vira nenhum leilão", () => {
    const j = leilao(["ondas"]);
    const cru = JSON.parse(JSON.stringify(j)) as Record<string, unknown>;
    expect(lerLeilao(null)).toBeNull();
    expect(lerLeilao({})).toBeNull();
    expect(lerLeilao({ ...cru, etapa: "outra" })).toBeNull();
    expect(lerLeilao({ ...cru, jogadores: ["ana"] })).toBeNull();
    expect(lerLeilao({ ...cru, saldos: { ana: -1, beto: 1000, caio: 1000 } })).toBeNull();
    expect(lerLeilao({ ...cru, saldos: { ana: 1000 } })).toBeNull();
    expect(lerLeilao({ ...cru, ordem: ["ondas"] })).toBeNull();
    expect(lerLeilao({ ...cru, ordem: [...j.ordem.slice(1), "abacaxi"] })).toBeNull();
    expect(lerLeilao({ ...cru, vez: 12 })).toBeNull();
    expect(lerLeilao({ ...cru, rodadas: [] })).toBeNull();
    expect(lerLeilao({ ...cru, rodadas: [{ lances: { zeca: 5 }, dono: null, sorteio: false, pagos: {} }] })).toBeNull();
    expect(lerLeilao({ ...cru, rodadas: [{ lances: {}, dono: "zeca", sorteio: false, pagos: {} }] })).toBeNull();
    expect(lerLeilao({ ...cru, prazo: "já" })).toBeNull();
  });
});

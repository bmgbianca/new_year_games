import { describe, expect, test } from "vitest";
import { CARTAS, cartasParaApresentar, type CartaId } from "../../compartilhado/leilao";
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

/** Fecha os lances uma vez: sai a carta revelada ou, se deu empate, a rodada de desempate aberta. */
function fechado(j: EstadoLeilao, lances: Record<string, number> = {}, aleatorio = primeiro): EstadoLeilao {
  const r = revelar(comLances(j, lances), aleatorio);
  if (r === null) throw new Error("não revelou");
  return r;
}

/** Fecha os lances até a carta ficar revelada: nos desempates ninguém aumenta, e o sorteio decide. */
function revelado(j: EstadoLeilao, lances: Record<string, number>, aleatorio = primeiro): EstadoLeilao {
  let r = fechado(j, lances, aleatorio);
  // Sem ninguém aumentar, um desempate basta para chegar ao sorteio.
  if (r.etapa === "lance") r = fechado(r, {}, aleatorio);
  if (r.etapa !== "revelar") throw new Error("a carta não ficou revelada");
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

  test("os lances vão de 5 em 5", () => {
    for (const valor of [1, 4, 12, 99, 998]) expect(darLance(j, "ana", valor)).toBeNull();
    for (const valor of [0, 5, 15, 100, 995]) expect(darLance(j, "ana", valor)).not.toBeNull();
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

  test("se ninguém oferece nada, a carta fica sem dono", () => {
    const r = revelado(j, { ana: 0 });
    expect(r.rodadas[0]).toMatchObject({ dono: null, sorteio: false, pagos: {} });
    expect(r.saldos).toEqual({ ana: 1000, beto: 1000, caio: 1000 });
  });

  test("na carta seguinte, o lance vai só até o que sobrou do saldo", () => {
    const segunda = seguinte(revelado(j, { beto: 300 }));
    expect(segunda).toMatchObject({ etapa: "lance", vez: 1 });
    expect(segunda.rodadas[1]?.lances).toEqual({});
    expect(darLance(segunda, "beto", 705)).toBeNull();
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

});

describe("empate na carta de sorte: os empatados voltam a dar lance", () => {
  const j = leilao(["ondas", "roma"]);
  const empate = fechado(comPrazo(j, 0, 30_000), { ana: 200, beto: 200, caio: 10 });

  test("ninguém leva ainda: abre uma rodada só para quem empatou, sem prazo marcado e sem ninguém pagar", () => {
    expect(empate.etapa).toBe("lance");
    expect(empate.prazo).toBeNull();
    expect(empate.rodadas[0]).toMatchObject({ dono: null, pagos: {}, desempate: { entre: ["ana", "beto"], valor: 200, numero: 1, deram: [] } });
    expect(empate.saldos).toEqual({ ana: 1000, beto: 1000, caio: 1000 });
  });

  test("no desempate só entra lance de quem empatou, de 5 em 5, e nunca abaixo do valor do empate", () => {
    expect(darLance(empate, "caio", 500)).toBeNull();
    expect(darLance(empate, "ana", 195)).toBeNull();
    expect(darLance(empate, "ana", 203)).toBeNull();
    expect(darLance(empate, "ana", 1005)).toBeNull();
    expect(darLance(empate, "ana", 200)).not.toBeNull();
    expect(darLance(empate, "ana", 1000)).not.toBeNull();
  });

  test("todos deram lance? no desempate só conta quem empatou", () => {
    expect(todosDeramLance(empate, TRES)).toBe(false);
    const um = comLances(empate, { ana: 250 });
    expect(todosDeramLance(um, TRES)).toBe(false);
    expect(todosDeramLance(comLances(um, { beto: 200 }), TRES)).toBe(true);
    // Só a Ana presente: basta ela.
    expect(todosDeramLance(um, ["ana", "caio"])).toBe(true);
  });

  test("quem aumenta mais leva e paga o novo lance, sem sorteio", () => {
    const r = fechado(empate, { ana: 250, beto: 205 });
    expect(r.etapa).toBe("revelar");
    expect(r.rodadas[0]).toMatchObject({ dono: "ana", sorteio: false, pagos: { ana: 250 }, lances: { ana: 250, beto: 205, caio: 10 } });
    expect(r.saldos).toEqual({ ana: 750, beto: 1000, caio: 1000 });
  });

  test("quem não dá lance no desempate fica com o lance que já tinha", () => {
    const r = fechado(empate, { beto: 205 });
    expect(r.rodadas[0]).toMatchObject({ dono: "beto", sorteio: false, pagos: { beto: 205 }, lances: { ana: 200, beto: 205, caio: 10 } });
  });

  test("empataram de novo num valor maior: outra rodada, a partir do novo valor", () => {
    const outra = fechado(empate, { ana: 300, beto: 300 });
    expect(outra.etapa).toBe("lance");
    expect(outra.rodadas[0]?.desempate).toEqual({ entre: ["ana", "beto"], valor: 300, numero: 2, deram: [] });
    expect(darLance(outra, "ana", 295)).toBeNull();
    expect(fechado(outra, { beto: 305 }).rodadas[0]).toMatchObject({ dono: "beto", pagos: { beto: 305 } });
  });

  test("de três empatados, só os que continuam empatados no topo seguem para a rodada seguinte", () => {
    const tres = fechado(j, { ana: 100, beto: 100, caio: 100 });
    expect(tres.rodadas[0]?.desempate).toMatchObject({ entre: TRES, valor: 100, numero: 1 });
    const dois = fechado(tres, { ana: 150, caio: 150 });
    expect(dois.rodadas[0]?.desempate).toMatchObject({ entre: ["ana", "caio"], valor: 150, numero: 2 });
    expect(darLance(dois, "beto", 500)).toBeNull();
    // Os três ficam onde estavam: ninguém aumentou, então acabou (no sorteio).
    expect(fechado(tres, { ana: 100, beto: 100, caio: 100 })).toMatchObject({ etapa: "revelar" });
  });

  test("se ninguém aumenta no desempate, aí o sorteio decide entre os empatados", () => {
    const a = fechado(empate, {}, primeiro);
    expect(a.etapa).toBe("revelar");
    expect(a.rodadas[0]).toMatchObject({ dono: "ana", sorteio: true, pagos: { ana: 200 } });
    expect(fechado(empate, { ana: 200, beto: 200 }, ultimo).rodadas[0]).toMatchObject({ dono: "beto", sorteio: true });
    expect(a.saldos).toEqual({ ana: 800, beto: 1000, caio: 1000 });
  });

  test("empate em zero não é empate: a carta fica sem dono, sem desempate", () => {
    expect(fechado(j, { ana: 0, beto: 0 })).toMatchObject({ etapa: "revelar" });
  });
});

describe("empate na carta de azar: os empatados no menor lance voltam a dar lance", () => {
  const j = leilao(["onda-cortada"]);
  const empate = fechado(j, { ana: 30, beto: 30, caio: 90 });

  test("abre o desempate entre quem ofereceu menos; quem já escapou não dá mais lance", () => {
    expect(empate.etapa).toBe("lance");
    expect(empate.rodadas[0]).toMatchObject({ dono: null, pagos: {}, desempate: { entre: ["ana", "beto"], valor: 30, numero: 1 } });
    expect(darLance(empate, "caio", 95)).toBeNull();
    expect(darLance(empate, "ana", 25)).toBeNull();
  });

  test("quem aumenta escapa pagando o novo lance; quem ficou para trás leva a carta sem pagar", () => {
    const r = fechado(empate, { ana: 60 });
    expect(r.etapa).toBe("revelar");
    expect(r.rodadas[0]).toMatchObject({ dono: "beto", sorteio: false, pagos: { ana: 60, caio: 90 } });
    expect(r.saldos).toEqual({ ana: 940, beto: 1000, caio: 910 });
  });

  test("os dois aumentam igual: outra rodada entre eles", () => {
    const outra = fechado(empate, { ana: 50, beto: 50 });
    expect(outra.rodadas[0]?.desempate).toMatchObject({ entre: ["ana", "beto"], valor: 50, numero: 2 });
    const r = fechado(outra, { beto: 55 });
    expect(r.rodadas[0]).toMatchObject({ dono: "ana", pagos: { beto: 55, caio: 90 } });
  });

  test("se ninguém aumenta, o sorteio decide, e quem empatou mas escapou paga o lance", () => {
    const r = fechado(empate, {}, ultimo);
    expect(r.rodadas[0]).toMatchObject({ dono: "beto", sorteio: true, pagos: { ana: 30, caio: 90 } });
    expect(r.saldos).toEqual({ ana: 970, beto: 1000, caio: 910 });
  });

  test("ninguém dá lance nenhum: todos empatam em zero e vão para o desempate", () => {
    const zero = fechado(j);
    expect(zero.rodadas[0]?.desempate).toMatchObject({ entre: TRES, valor: 0, numero: 1 });
    // Só o Caio se mexe: os outros dois continuam empatados em zero e voltam a dar lance.
    const dois = fechado(zero, { caio: 5 });
    expect(dois.rodadas[0]?.desempate).toMatchObject({ entre: ["ana", "beto"], valor: 0, numero: 2 });
    const r = fechado(dois, {}, primeiro);
    expect(r.rodadas[0]).toMatchObject({ dono: "ana", sorteio: true, pagos: { caio: 5 } });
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
  const comDois = comLances(j, { ana: 125, beto: 455 });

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
      meuLance: 125,
      meuSaldo: 1000,
      minhasCartas: [],
      arremate: null,
      final: null,
      vencedores: null,
    });
    expect(JSON.stringify(v)).not.toContain("455");
    expect(JSON.stringify(v)).not.toContain("roma");
  });

  test("quem só assiste não tem saldo nem lance, e não vê o de ninguém", () => {
    const v = visaoDoLeilao(comDois, "dora", 11_000);
    expect(v).toMatchObject({ meuLance: null, meuSaldo: null, minhasCartas: [] });
    expect(JSON.stringify(v)).not.toContain("125");
    expect(JSON.stringify(visaoDoLeilao(comDois, null, 11_000))).not.toContain("455");
  });

  test("revelada: os lances de todos, do maior para o menor, quem levou e quanto cada um pagou", () => {
    const r = revelar(comDois, primeiro) as EstadoLeilao;
    const v = visaoDoLeilao(r, "ana", 40_000);
    expect(v).toMatchObject({ etapa: "revelar", restaMs: null, meuSaldo: 1000, minhasCartas: [] });
    expect(v.arremate).toEqual({
      dono: "beto",
      sorteio: false,
      desempates: 0,
      lances: [
        { pessoa: "beto", valor: 455, emBranco: false, pagou: 455 },
        { pessoa: "ana", valor: 125, emBranco: false, pagou: 0 },
        { pessoa: "caio", valor: 0, emBranco: true, pagou: 0 },
      ],
    });
    expect(visaoDoLeilao(r, "beto", 40_000)).toMatchObject({ meuSaldo: 545, minhasCartas: ["ondas"] });
  });

  test("na carta seguinte, as cartas e o saldo de cada um continuam só com o dono", () => {
    const segunda = seguinte(revelar(comDois, primeiro) as EstadoLeilao);
    expect(visaoDoLeilao(segunda, "beto", 0)).toMatchObject({ rodada: 2, carta: "roma", minhasCartas: ["ondas"], meuSaldo: 545, arremate: null });
    const daAna = visaoDoLeilao(segunda, "ana", 0);
    expect(daAna).toMatchObject({ minhasCartas: [], meuSaldo: 1000, deramLance: [], meuLance: null });
    expect(JSON.stringify(daAna)).not.toContain("545");
    expect(JSON.stringify(daAna)).not.toContain("ondas");
  });

  test("todo mundo vê quantas cartas cada jogador tem, mas não quais", () => {
    expect(visaoDoLeilao(comDois, "ana", 11_000).quantasCartas).toEqual({ ana: 0, beto: 0, caio: 0 });
    const r = revelar(comDois, primeiro) as EstadoLeilao;
    // Na revelação a carta que acabou de sair já conta para quem ficou com ela.
    expect(visaoDoLeilao(r, "ana", 40_000).quantasCartas).toEqual({ ana: 0, beto: 1, caio: 0 });
    const segunda = seguinte(r);
    for (const quem of ["ana", "beto", "dora", null]) {
      expect(visaoDoLeilao(segunda, quem, 0).quantasCartas).toEqual({ ana: 0, beto: 1, caio: 0 });
    }
    expect(JSON.stringify(visaoDoLeilao(segunda, "ana", 0))).not.toContain("ondas");
  });

  test("carta de azar também conta como carta de quem ficou com ela", () => {
    const azar = revelado(leilao(["nota-falsa"]), { ana: 10, beto: 20, caio: 5 });
    expect(visaoDoLeilao(azar, "ana", 0).quantasCartas).toEqual({ ana: 0, beto: 0, caio: 1 });
  });

  test("no desempate: todos sabem quem empatou e em quanto, mas os novos lances continuam secretos", () => {
    const empate = comPrazo(fechado(leilao(["ondas"]), { ana: 200, beto: 200, caio: 10 }), 50_000, 30_000);
    expect(visaoDoLeilao(empate, "caio", 60_000)).toMatchObject({
      etapa: "lance",
      carta: "ondas",
      restaMs: 20_000,
      desempate: { entre: ["ana", "beto"], valor: 200, numero: 1 },
      deramLance: [],
      meuLance: 10,
      arremate: null,
    });
    const comUm = comLances(empate, { ana: 345 });
    expect(visaoDoLeilao(comUm, "ana", 60_000)).toMatchObject({ deramLance: ["ana"], meuLance: 345 });
    expect(visaoDoLeilao(comUm, "beto", 60_000)).toMatchObject({ deramLance: ["ana"], meuLance: 200 });
    for (const quem of ["beto", "caio", "dora", null]) expect(JSON.stringify(visaoDoLeilao(comUm, quem, 60_000))).not.toContain("345");
    // O lance de quem ficou de fora do empate também não aparece para os outros antes da hora.
    expect(JSON.stringify(visaoDoLeilao(comUm, "ana", 60_000))).not.toContain('"meuLance":10');
  });

  test("fora do desempate não há desempate na visão, e a revelação diz quantos desempates houve", () => {
    expect(visaoDoLeilao(comDois, "ana", 11_000).desempate).toBeNull();
    const direto = revelar(comDois, primeiro) as EstadoLeilao;
    expect(visaoDoLeilao(direto, "ana", 0)).toMatchObject({ desempate: null, arremate: { desempates: 0 } });
    const empate = fechado(leilao(["ondas"]), { ana: 200, beto: 200 });
    const r = fechado(empate, { ana: 250 });
    expect(visaoDoLeilao(r, "caio", 0)).toMatchObject({ desempate: null, arremate: { dono: "ana", desempates: 1, sorteio: false } });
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
    const j = seguinte(revelado(comPrazo(leilao(["ondas", "onda-cortada"]), 0, 30_000), { ana: 100, beto: 5 }));
    const comLance = comPrazo(comLances(j, { caio: 5 }), 5_000, 30_000);
    expect(lerLeilao(JSON.parse(JSON.stringify(comLance)))).toEqual(comLance);
  });

  test("um desempate em andamento também volta igual", () => {
    const empate = comLances(comPrazo(fechado(leilao(["ondas"]), { ana: 200, beto: 200 }), 0, 30_000), { ana: 250 });
    expect(empate.rodadas[0]?.desempate).toEqual({ entre: ["ana", "beto"], valor: 200, numero: 1, deram: ["ana"] });
    expect(lerLeilao(JSON.parse(JSON.stringify(empate)))).toEqual(empate);
  });

  test("um leilão gravado antes de existir desempate volta sem desempate", () => {
    const j = leilao(["ondas"]);
    const antigo = JSON.parse(JSON.stringify(j)) as { rodadas: Record<string, unknown>[] };
    for (const r of antigo.rodadas) delete r.desempate;
    expect(lerLeilao(antigo)).toEqual(j);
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
    const rodada = { lances: {}, dono: null, sorteio: false, pagos: {} };
    expect(lerLeilao({ ...cru, rodadas: [{ ...rodada, desempate: { entre: ["zeca"], valor: 5, numero: 1, deram: [] } }] })).toBeNull();
    expect(lerLeilao({ ...cru, rodadas: [{ ...rodada, desempate: { entre: ["ana", "beto"], valor: -5, numero: 1, deram: [] } }] })).toBeNull();
    expect(lerLeilao({ ...cru, rodadas: [{ ...rodada, desempate: "sim" }] })).toBeNull();
  });
});

describe("apresentar as cartas nas regras", () => {
  test("da que vale menos para a que vale mais, com as duas de azar no fim", () => {
    expect(cartasParaApresentar().map((c) => c.id)).toEqual([
      "lentilhas",
      "vassoura",
      "uvas",
      "branco",
      "louro",
      "ervas",
      "roma",
      "sapato",
      "ondas",
      "espumante",
      "nota-falsa",
      "onda-cortada",
    ]);
  });

  test("não mexe no catálogo", () => {
    cartasParaApresentar();
    expect(CARTAS[0]?.id).toBe("lentilhas");
    expect(CARTAS[11]?.id).toBe("nota-falsa");
  });
});

import { describe, expect, test } from "vitest";
import type { Acao, Motivo, Participante } from "../compartilhado/tipos";
import { aplicar, estadoInicial, pessoaDaSessao, visaoPublica, type EstadoFesta } from "./festa";

const P: Participante[] = [
  { id: "ana", nome: "Ana", artigo: "a", foto: null, conduz: true },
  { id: "beto", nome: "Beto", artigo: "o", foto: null, conduz: false },
  { id: "caio", nome: "Caio", artigo: "o", foto: null, conduz: false },
];

type Passo = [sessao: string, acao: Acao];

function seguir(passos: Passo[], inicio: EstadoFesta = estadoInicial()): EstadoFesta {
  return passos.reduce((estado, [sessao, acao]) => {
    const r = aplicar(estado, sessao, acao, P);
    if (!r.ok) throw new Error(`${acao.tipo} falhou: ${r.motivo}`);
    return r.estado;
  }, inicio);
}

function motivo(estado: EstadoFesta, sessao: string, acao: Acao): Motivo | null {
  const r = aplicar(estado, sessao, acao, P);
  return r.ok ? null : r.motivo;
}

const comAnaPronta = seguir([
  ["s1", { tipo: "entrar", pessoa: "ana" }],
  ["s1", { tipo: "escolherAmuleto", amuleto: "roma" }],
  ["s1", { tipo: "escolherCor", cor: "rosa" }],
  ["s1", { tipo: "confirmar" }],
]);
const comAnaEBeto = seguir([["s2", { tipo: "entrar", pessoa: "beto" }]], comAnaPronta);
const comHubAberto = seguir([["s1", { tipo: "abrirHub" }]], comAnaPronta);

describe("lugares", () => {
  test("entrar em lugar livre", () => {
    const e = seguir([["s1", { tipo: "entrar", pessoa: "ana" }]]);
    expect(e.lugares.ana).toEqual({ sessao: "s1", amuleto: null, cor: null, pronta: false });
    expect(pessoaDaSessao(e, "s1")).toBe("ana");
  });

  test("pessoa desconhecida", () =>
    expect(motivo(estadoInicial(), "s1", { tipo: "entrar", pessoa: "zeca" })).toBe("pessoa-desconhecida"));

  test("lugar ocupado sem assumir", () =>
    expect(motivo(comAnaPronta, "s2", { tipo: "entrar", pessoa: "ana" })).toBe("ocupado"));

  test("com o hub aberto, quem está pronta não entra como outra pessoa", () =>
    expect(motivo(comHubAberto, "s1", { tipo: "entrar", pessoa: "beto" })).toBe("hub-aberto"));

  test("assumir mantém o avatar e tira o aparelho antigo", () => {
    const e = seguir([["s2", { tipo: "entrar", pessoa: "ana", assumir: true }]], comAnaPronta);
    expect(e.lugares.ana).toEqual({ ...comAnaPronta.lugares.ana, sessao: "s2" });
    expect(pessoaDaSessao(e, "s1")).toBeNull();
  });

  test("assumir funciona mesmo com o hub aberto", () => {
    const e = seguir([["s2", { tipo: "entrar", pessoa: "ana", assumir: true }]], comHubAberto);
    expect(pessoaDaSessao(e, "s2")).toBe("ana");
    expect(e.fase).toBe("hub");
  });

  test("entrar de novo na mesma pessoa não muda nada", () =>
    expect(seguir([["s1", { tipo: "entrar", pessoa: "ana" }]], comAnaPronta)).toEqual(comAnaPronta));

  test("sessão que troca de pessoa libera o lugar e o amuleto antigos", () => {
    const e = seguir([["s1", { tipo: "entrar", pessoa: "beto" }]], comAnaPronta);
    expect(e.lugares.ana).toBeUndefined();
    expect(pessoaDaSessao(e, "s1")).toBe("beto");
    expect(motivo(e, "s1", { tipo: "escolherAmuleto", amuleto: "roma" })).toBeNull();
  });

  test("desfazer antes de confirmar libera o lugar", () => {
    const e = seguir([
      ["s1", { tipo: "entrar", pessoa: "ana" }],
      ["s1", { tipo: "escolherAmuleto", amuleto: "roma" }],
      ["s1", { tipo: "desfazer" }],
    ]);
    expect(e.lugares.ana).toBeUndefined();
    expect(pessoaDaSessao(e, "s1")).toBeNull();
  });

  test("desfazer depois de pronta, na sala, libera o lugar", () =>
    expect(seguir([["s1", { tipo: "desfazer" }]], comAnaPronta).lugares.ana).toBeUndefined());

  test("com as brincadeiras abertas, a pessoa ainda consegue sair e voltar às fotos", () => {
    const e = seguir([["s1", { tipo: "desfazer" }]], comHubAberto);
    expect(e.lugares.ana).toBeUndefined();
    expect(pessoaDaSessao(e, "s1")).toBeNull();
    expect(e.fase).toBe("hub");
  });

  test("quem saiu com as brincadeiras abertas pode entrar como outra pessoa", () => {
    const e = seguir(
      [
        ["s1", { tipo: "desfazer" }],
        ["s1", { tipo: "entrar", pessoa: "beto" }],
      ],
      comHubAberto,
    );
    expect(pessoaDaSessao(e, "s1")).toBe("beto");
    expect(e.lugares.ana).toBeUndefined();
  });

  test("ação de quem não tem lugar", () =>
    expect(motivo(estadoInicial(), "s9", { tipo: "confirmar" })).toBe("sem-lugar"));

  test("aplicar não altera o estado recebido", () => {
    const antes = structuredClone(comAnaPronta);
    aplicar(comAnaPronta, "s1", { tipo: "escolherAmuleto", amuleto: "uva" }, P);
    aplicar(comAnaPronta, "s1", { tipo: "desfazer" }, P);
    expect(comAnaPronta).toEqual(antes);
  });
});

describe("avatar", () => {
  test("trocar de amuleto libera o anterior para outra pessoa", () => {
    const e = seguir([["s1", { tipo: "escolherAmuleto", amuleto: "uva" }]], comAnaEBeto);
    expect(e.lugares.ana.amuleto).toBe("uva");
    expect(motivo(e, "s2", { tipo: "escolherAmuleto", amuleto: "roma" })).toBeNull();
  });

  test("amuleto de outra pessoa", () =>
    expect(motivo(comAnaEBeto, "s2", { tipo: "escolherAmuleto", amuleto: "roma" })).toBe("amuleto-ocupado"));

  test("escolher de novo o próprio amuleto", () =>
    expect(motivo(comAnaPronta, "s1", { tipo: "escolherAmuleto", amuleto: "roma" })).toBeNull());

  test("duas pessoas com a mesma cor", () => {
    const e = seguir([["s2", { tipo: "escolherCor", cor: "rosa" }]], comAnaEBeto);
    expect(e.lugares.ana.cor).toBe("rosa");
    expect(e.lugares.beto.cor).toBe("rosa");
  });

  test("confirmar sem amuleto ou sem cor", () => {
    const semNada = seguir([["s1", { tipo: "entrar", pessoa: "ana" }]]);
    expect(motivo(semNada, "s1", { tipo: "confirmar" })).toBe("avatar-incompleto");
    const soAmuleto = seguir([["s1", { tipo: "escolherAmuleto", amuleto: "roma" }]], semNada);
    expect(motivo(soAmuleto, "s1", { tipo: "confirmar" })).toBe("avatar-incompleto");
    const soCor = seguir([["s1", { tipo: "escolherCor", cor: "azul" }]], semNada);
    expect(motivo(soCor, "s1", { tipo: "confirmar" })).toBe("avatar-incompleto");
  });

  test("confirmar com os dois deixa pronta; confirmar de novo não muda nada", () => {
    expect(comAnaPronta.lugares.ana.pronta).toBe(true);
    expect(seguir([["s1", { tipo: "confirmar" }]], comAnaPronta)).toEqual(comAnaPronta);
  });

  test("pronta na sala pode trocar amuleto e cor", () => {
    const e = seguir(
      [
        ["s1", { tipo: "escolherAmuleto", amuleto: "ondas" }],
        ["s1", { tipo: "escolherCor", cor: "preto" }],
      ],
      comAnaPronta,
    );
    expect(e.lugares.ana).toEqual({ sessao: "s1", amuleto: "ondas", cor: "preto", pronta: true });
  });

  test("pronta com o hub aberto não troca", () => {
    expect(motivo(comHubAberto, "s1", { tipo: "escolherAmuleto", amuleto: "uva" })).toBe("hub-aberto");
    expect(motivo(comHubAberto, "s1", { tipo: "escolherCor", cor: "azul" })).toBe("hub-aberto");
  });

  test("quem chega com o hub aberto escolhe, confirma e fica pronta", () => {
    const e = seguir(
      [
        ["s2", { tipo: "entrar", pessoa: "beto" }],
        ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
        ["s2", { tipo: "escolherCor", cor: "verde" }],
        ["s2", { tipo: "escolherAmuleto", amuleto: "lentilha" }],
        ["s2", { tipo: "confirmar" }],
      ],
      comHubAberto,
    );
    expect(e.lugares.beto).toEqual({ sessao: "s2", amuleto: "lentilha", cor: "verde", pronta: true });
    expect(e.fase).toBe("hub");
  });
});

describe("conduzir", () => {
  test("só quem conduz abre, fecha e recomeça", () => {
    for (const tipo of ["abrirHub", "fecharHub", "recomecar"] as const) {
      expect(motivo(comAnaEBeto, "s2", { tipo })).toBe("so-quem-conduz");
    }
  });

  test("abrir e fechar mudam a fase; repetir não muda nada", () => {
    expect(comHubAberto.fase).toBe("hub");
    expect(seguir([["s1", { tipo: "abrirHub" }]], comHubAberto)).toEqual(comHubAberto);
    const fechado = seguir([["s1", { tipo: "fecharHub" }]], comHubAberto);
    expect(fechado).toEqual(comAnaPronta);
    expect(seguir([["s1", { tipo: "fecharHub" }]], fechado)).toEqual(comAnaPronta);
  });

  test("recomeçar devolve o estado inicial", () =>
    expect(seguir([["s1", { tipo: "recomecar" }]], comHubAberto)).toEqual(estadoInicial()));

  test("quem conduz assume em outro aparelho e continua conduzindo", () => {
    const e = seguir(
      [
        ["s2", { tipo: "entrar", pessoa: "ana", assumir: true }],
        ["s2", { tipo: "fecharHub" }],
      ],
      comHubAberto,
    );
    expect(e.fase).toBe("sala");
    expect(motivo(e, "s1", { tipo: "abrirHub" })).toBe("sem-lugar");
  });
});

describe("visão pública", () => {
  test("lista todos na ordem da configuração, com voce e ausente certos, sem vazar a sessão", () => {
    const v = visaoPublica(comAnaPronta, "s1", new Set(), P);
    expect(v.fase).toBe("sala");
    expect(v.voce).toBe("ana");
    expect(v.pessoas.map((p) => p.id)).toEqual(["ana", "beto", "caio"]);
    expect(v.pessoas[0]).toMatchObject({
      nome: "Ana",
      entrou: true,
      amuleto: "roma",
      cor: "rosa",
      pronta: true,
      ausente: true,
      conduz: true,
    });
    expect(v.pessoas[1]).toMatchObject({ entrou: false, amuleto: null, cor: null, pronta: false, ausente: false });
    expect(JSON.stringify(v)).not.toContain("s1");
    expect(visaoPublica(comAnaPronta, "s1", new Set(["s1"]), P).pessoas[0].ausente).toBe(false);
  });

  test("cada pessoa leva o seu artigo, para a tela dizer \"Sou a Ana\" e \"Sou o Beto\"", () => {
    const v = visaoPublica(estadoInicial(), "s1", new Set(), P);
    expect(v.pessoas.map((p) => p.artigo)).toEqual(["a", "o", "o"]);
  });

  test("para quem não tem lugar, voce é nulo", () =>
    expect(visaoPublica(comAnaPronta, "s9", new Set(["s9"]), P).voce).toBeNull());
});

import { describe, expect, test } from "vitest";
import type { Acao, Motivo, Participante } from "../compartilhado/tipos";
import { aplicar, esgotarTempo, estadoInicial, pessoaDaSessao, visaoPublica, type EstadoFesta } from "./festa";
import type { Pergunta } from "./quiz/perguntas";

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

describe("quiz", () => {
  const PERGUNTAS = [
    { tipo: "mes" as const, texto: "Quando foi?", imagem: null, opcoes: null, respostas: ["3"] },
    { tipo: "opcoes" as const, texto: "Quem foi?", imagem: null, opcoes: ["Ana", "Beto"], respostas: ["Beto"] },
  ];
  /** Ana (s1, conduz) e Beto (s2) prontos, com as brincadeiras abertas. */
  const doisNoHub = seguir(
    [
      ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
      ["s2", { tipo: "escolherCor", cor: "azul" }],
      ["s2", { tipo: "confirmar" }],
      ["s1", { tipo: "abrirHub" }],
    ],
    comAnaEBeto,
  );
  /** O relógio dos testes: a partida começa neste instante. */
  const AGORA = 1_000;
  const agir = (estado: EstadoFesta, sessao: string, acao: Acao, perguntas: Pergunta[] = PERGUNTAS) =>
    aplicar(estado, sessao, acao, P, { sorteadas: perguntas, agora: AGORA });
  const depois = (estado: EstadoFesta, passos: Passo[]): EstadoFesta =>
    passos.reduce((e, [sessao, acao]) => {
      const r = agir(e, sessao, acao);
      if (!r.ok) throw new Error(`${acao.tipo} falhou: ${r.motivo}`);
      return r.estado;
    }, estado);
  const recusa = (estado: EstadoFesta, sessao: string, acao: Acao, perguntas: Pergunta[] = PERGUNTAS) => {
    const r = agir(estado, sessao, acao, perguntas);
    return r.ok ? null : r.motivo;
  };
  const jogando = depois(doisNoHub, [["s1", { tipo: "quizComecar" }]]);

  test("a festa começa sem partida nenhuma", () => {
    expect(estadoInicial().quiz).toBeNull();
    expect(visaoPublica(doisNoHub, "s1", new Set(), P).quiz).toBeNull();
  });

  test("só quem conduz começa, e só com as brincadeiras abertas", () => {
    expect(recusa(doisNoHub, "s2", { tipo: "quizComecar" })).toBe("so-quem-conduz");
    expect(recusa(comAnaPronta, "s1", { tipo: "quizComecar" })).toBe("quiz-fechado");
  });

  test("sem perguntas no arquivo a partida não começa", () =>
    expect(recusa(doisNoHub, "s1", { tipo: "quizComecar" }, [])).toBe("sem-perguntas"));

  test("começada a partida, todos recebem a primeira pergunta, sem a resposta", () => {
    const v = visaoPublica(jogando, "s2", new Set(), P).quiz;
    expect(v?.pergunta).toEqual({ tipo: "mes", texto: "Quando foi?", imagem: null, opcoes: null });
    expect(v?.gabarito).toBeNull();
  });

  test("com uma partida em andamento não se começa outra; depois do fim, sim", () => {
    expect(recusa(jogando, "s1", { tipo: "quizComecar" })).toBe("quiz-fechado");
    const noFim = depois(jogando, [
      ["s1", { tipo: "quizRevelar" }],
      ["s1", { tipo: "quizAvancar" }],
      ["s1", { tipo: "quizRevelar" }],
      ["s1", { tipo: "quizAvancar" }],
    ]);
    expect(noFim.quiz?.etapa).toBe("fim");
    expect(depois(noFim, [["s1", { tipo: "quizComecar" }]]).quiz?.etapa).toBe("pergunta");
  });

  test("quando todos os prontos respondem, a resposta aparece sozinha", () => {
    const um = depois(jogando, [["s2", { tipo: "quizResponder", resposta: "3" }]]);
    expect(um.quiz?.etapa).toBe("pergunta");
    const todos = depois(um, [["s1", { tipo: "quizResponder", resposta: "4" }]]);
    expect(todos.quiz?.etapa).toBe("resposta");
    expect(visaoPublica(todos, "s1", new Set(), P).quiz).toMatchObject({ gabarito: "Março", acertaram: ["beto"] });
  });

  test("resposta fora do formato da pergunta, sem partida ou de quem não está pronto", () => {
    expect(recusa(jogando, "s2", { tipo: "quizResponder", resposta: "13" })).toBe("acao-invalida");
    expect(recusa(doisNoHub, "s2", { tipo: "quizResponder", resposta: "3" })).toBe("quiz-fechado");
    expect(recusa(jogando, "s9", { tipo: "quizResponder", resposta: "3" })).toBe("sem-lugar");
    const comCaio = depois(jogando, [["s3", { tipo: "entrar", pessoa: "caio" }]]);
    expect(recusa(comCaio, "s3", { tipo: "quizResponder", resposta: "3" })).toBe("avatar-incompleto");
  });

  test("quem conduz pode mostrar a resposta sem esperar todo mundo, e passar para a próxima", () => {
    expect(recusa(jogando, "s2", { tipo: "quizRevelar" })).toBe("so-quem-conduz");
    const revelada = depois(jogando, [["s1", { tipo: "quizRevelar" }]]);
    expect(revelada.quiz?.etapa).toBe("resposta");
    expect(recusa(revelada, "s2", { tipo: "quizAvancar" })).toBe("so-quem-conduz");
    expect(recusa(revelada, "s1", { tipo: "quizRevelar" })).toBe("quiz-fechado");
    const segunda = depois(revelada, [["s1", { tipo: "quizAvancar" }]]);
    expect(visaoPublica(segunda, "s2", new Set(), P).quiz).toMatchObject({ rodada: 2, etapa: "pergunta" });
  });

  test("quem conduz encerra a partida; voltar todos para a sala também encerra", () => {
    expect(recusa(jogando, "s2", { tipo: "quizEncerrar" })).toBe("so-quem-conduz");
    expect(depois(jogando, [["s1", { tipo: "quizEncerrar" }]]).quiz).toBeNull();
    expect(depois(jogando, [["s1", { tipo: "fecharHub" }]]).quiz).toBeNull();
    expect(recusa(doisNoHub, "s1", { tipo: "quizEncerrar" })).toBe("quiz-fechado");
  });

  test("cada pergunta abre com 30 segundos, e o celular recebe quanto falta", () => {
    expect(jogando.quiz?.prazo).toBe(31_000);
    expect(visaoPublica(jogando, "s2", new Set(), P, 11_000).quiz?.restaMs).toBe(20_000);
    const segunda = depois(jogando, [
      ["s1", { tipo: "quizRevelar" }],
      ["s1", { tipo: "quizAvancar" }],
    ]);
    expect(segunda.quiz?.prazo).toBe(31_000);
    const maisTarde = aplicar(
      depois(jogando, [["s1", { tipo: "quizRevelar" }]]),
      "s1",
      { tipo: "quizAvancar" },
      P,
      { agora: 50_000 },
    );
    expect(maisTarde.ok && maisTarde.estado.quiz?.prazo).toBe(80_000);
  });

  test("o tempo por pergunta pode ser outro (para os testes de rede)", () => {
    const r = aplicar(doisNoHub, "s1", { tipo: "quizComecar" }, P, { sorteadas: PERGUNTAS, agora: 0, tempoMs: 200 });
    expect(r.ok && r.estado.quiz?.prazo).toBe(200);
  });

  test("esgotado o tempo, a resposta aparece e quem não respondeu fica em branco", () => {
    const um = depois(jogando, [["s2", { tipo: "quizResponder", resposta: "3" }]]);
    expect(esgotarTempo(um, 30_999)).toBe(um);
    const esgotado = esgotarTempo(um, 31_000);
    expect(esgotado.quiz?.etapa).toBe("resposta");
    const v = visaoPublica(esgotado, "s1", new Set(), P, 31_000).quiz;
    expect(v).toMatchObject({ acertaram: ["beto"], minhaResposta: null, restaMs: null });
  });

  test("resposta que chega depois do tempo é recusada", () => {
    const r = aplicar(jogando, "s2", { tipo: "quizResponder", resposta: "3" }, P, { agora: 31_000 });
    expect(r).toMatchObject({ ok: false, motivo: "quiz-fechado" });
  });

  test("sem partida, ou com a resposta já revelada, o relógio não muda nada", () => {
    expect(esgotarTempo(doisNoHub, 99_000)).toBe(doisNoHub);
    const revelada = depois(jogando, [["s1", { tipo: "quizRevelar" }]]);
    expect(esgotarTempo(revelada, 99_000)).toBe(revelada);
  });

  describe("validar uma resposta digitada", () => {
    const DIGITADAS = [
      { tipo: "texto" as const, texto: "Qual filme?", imagem: null, opcoes: null, respostas: ["O Agente Secreto"] },
      ...PERGUNTAS,
    ];
    const comecada = agir(doisNoHub, "s1", { tipo: "quizComecar" }, DIGITADAS);
    if (!comecada.ok) throw new Error("a partida de teste não começou");
    /** A Ana acertou, o app recusou a resposta do Beto, e com as duas respostas a rodada revelou sozinha. */
    const revelada = depois(comecada.estado, [
      ["s1", { tipo: "quizResponder", resposta: "o agente secreto" }],
      ["s2", { tipo: "quizResponder", resposta: "agente secreto do Wagner Moura" }],
    ]);
    const validar: Acao = { tipo: "quizValidar", pessoa: "beto", vale: true };

    test("só quem conduz valida", () => expect(recusa(revelada, "s2", validar)).toBe("so-quem-conduz"));

    test("quem conduz conta a resposta como certa, e todos veem o placar corrigido", () => {
      expect(visaoPublica(revelada, "s2", new Set(), P).quiz?.acertaram).toEqual(["ana"]);
      const v = visaoPublica(depois(revelada, [["s1", validar]]), "s2", new Set(), P).quiz;
      expect(v?.acertaram).toEqual(["ana", "beto"]);
      expect(v?.placar).toContainEqual({ pessoa: "beto", pontos: 1 });
    });

    test("e pode voltar atrás", () => {
      const desfeita = depois(revelada, [["s1", validar], ["s1", { ...validar, vale: false }]]);
      expect(visaoPublica(desfeita, "s2", new Set(), P).quiz?.acertaram).toEqual(["ana"]);
    });

    test("fora da resposta revelada, ou para quem não respondeu, não há o que validar", () => {
      expect(recusa(comecada.estado, "s1", validar)).toBe("quiz-fechado");
      expect(recusa(revelada, "s1", { tipo: "quizValidar", pessoa: "caio", vale: true })).toBe("quiz-fechado");
      expect(recusa(doisNoHub, "s1", validar)).toBe("quiz-fechado");
    });
  });
});

describe("resoluções", () => {
  /** Ana (s1, conduz), Beto (s2) e Caio (s3) prontos, com as brincadeiras abertas. */
  const tresNoHub = seguir(
    [
      ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
      ["s2", { tipo: "escolherCor", cor: "azul" }],
      ["s2", { tipo: "confirmar" }],
      ["s3", { tipo: "entrar", pessoa: "caio" }],
      ["s3", { tipo: "escolherAmuleto", amuleto: "ondas" }],
      ["s3", { tipo: "escolherCor", cor: "verde" }],
      ["s3", { tipo: "confirmar" }],
      ["s1", { tipo: "abrirHub" }],
    ],
    comAnaEBeto,
  );
  const tres = (quem: string): Acao => ({ tipo: "resolucoesEscrever", textos: [`${quem} 1`, `${quem} 2`, `${quem} 3`] });
  const aberto = seguir([["s1", { tipo: "resolucoesComecar" }]], tresNoHub);
  const escrito = seguir([["s1", tres("ana")], ["s2", tres("beto")], ["s3", tres("caio")]], aberto);
  const distribuido = seguir([["s1", { tipo: "resolucoesDistribuir" }]], escrito);
  const ver = (e: EstadoFesta, sessao: string) => visaoPublica(e, sessao, new Set(), P).resolucoes;
  /** Os palpites de uma sessão: sempre na primeira pessoa possível. */
  const palpites = (e: EstadoFesta, sessao: string): Acao => {
    const v = ver(e, sessao);
    const alvo = v?.jogadores.find((p) => p !== pessoaDaSessao(e, sessao)) as string;
    return { tipo: "resolucoesPalpitar", palpites: Object.fromEntries((v?.recebidas ?? []).map((r) => [r.id, alvo])) };
  };

  test("a festa começa sem a brincadeira", () => {
    expect(estadoInicial().resolucoes).toBeNull();
    expect(ver(tresNoHub, "s1")).toBeNull();
  });

  test("só quem conduz começa, e só com as brincadeiras abertas", () => {
    expect(motivo(tresNoHub, "s2", { tipo: "resolucoesComecar" })).toBe("so-quem-conduz");
    expect(motivo(comAnaPronta, "s1", { tipo: "resolucoesComecar" })).toBe("resolucoes-fechadas");
    expect(ver(aberto, "s2")).toMatchObject({ etapa: "escrever", escreveram: [] });
  });

  test("uma brincadeira de cada vez: nem resoluções com o quiz aberto, nem quiz com as resoluções abertas", () => {
    const pergunta = { tipo: "mes" as const, texto: "Quando?", imagem: null, opcoes: null, respostas: ["3"] };
    const comQuiz = aplicar(tresNoHub, "s1", { tipo: "quizComecar" }, P, { sorteadas: [pergunta] });
    if (!comQuiz.ok) throw new Error("o quiz de teste não começou");
    expect(motivo(comQuiz.estado, "s1", { tipo: "resolucoesComecar" })).toBe("resolucoes-fechadas");
    const r = aplicar(aberto, "s1", { tipo: "quizComecar" }, P, { sorteadas: [pergunta] });
    expect(r).toMatchObject({ ok: false, motivo: "quiz-fechado" });
    expect(motivo(aberto, "s1", { tipo: "resolucoesComecar" })).toBe("resolucoes-fechadas");
  });

  test("cada pessoa pronta entrega as suas três; as outras só sabem que ela entregou", () => {
    const e = seguir([["s2", tres("beto")]], aberto);
    expect(ver(e, "s2")).toMatchObject({ escreveram: ["beto"], minhas: ["beto 1", "beto 2", "beto 3"] });
    expect(JSON.stringify(ver(e, "s1"))).not.toContain("beto 1");
    expect(motivo(aberto, "s2", { tipo: "resolucoesEscrever", textos: ["só uma"] })).toBe("acao-invalida");
    expect(motivo(aberto, "s9", tres("x"))).toBe("sem-lugar");
    expect(motivo(tresNoHub, "s2", tres("beto"))).toBe("resolucoes-fechadas");
  });

  test("só quem conduz distribui, e precisa de pelo menos duas pessoas", () => {
    expect(motivo(escrito, "s2", { tipo: "resolucoesDistribuir" })).toBe("so-quem-conduz");
    const sozinha = seguir([["s1", tres("ana")]], aberto);
    expect(motivo(sozinha, "s1", { tipo: "resolucoesDistribuir" })).toBe("faltam-autores");
    expect(ver(distribuido, "s2")?.etapa).toBe("adivinhar");
  });

  test("distribuídas, cada um recebe três de outras pessoas, sem saber de quem", () => {
    for (const [sessao, nome] of [["s1", "ana"], ["s2", "beto"], ["s3", "caio"]] as const) {
      const v = ver(distribuido, sessao);
      expect(v?.recebidas).toHaveLength(3);
      expect(v?.recebidas.every((r) => !r.texto.startsWith(nome))).toBe(true);
      expect(JSON.stringify(v)).not.toContain("autor\":\"");
    }
  });

  test("quando todos apostam a revelação começa; quem conduz abre e passa as resoluções", () => {
    const apostado = ["s1", "s2", "s3"].reduce((e, s) => seguir([[s, palpites(e, s)]], e), distribuido);
    expect(ver(apostado, "s2")).toMatchObject({ etapa: "revelar", naMesa: { numero: 1, total: 9, aberta: false } });
    expect(motivo(apostado, "s2", { tipo: "resolucoesAvancar" })).toBe("so-quem-conduz");
    const aberta = seguir([["s1", { tipo: "resolucoesAvancar" }]], apostado);
    expect(ver(aberta, "s2")?.naMesa).toMatchObject({ numero: 1, aberta: true });
    expect(ver(aberta, "s2")?.naMesa?.autor).not.toBeNull();
    const fim = seguir(
      Array.from({ length: 17 }, (): Passo => ["s1", { tipo: "resolucoesAvancar" }]),
      aberta,
    );
    expect(ver(fim, "s2")?.etapa).toBe("fim");
    expect(ver(fim, "s2")?.placar).toHaveLength(3);
  });

  test("quem conduz pode começar a revelação sem esperar os palpites", () => {
    expect(motivo(distribuido, "s2", { tipo: "resolucoesRevelar" })).toBe("so-quem-conduz");
    expect(ver(seguir([["s1", { tipo: "resolucoesRevelar" }]], distribuido), "s2")?.etapa).toBe("revelar");
    expect(motivo(aberto, "s1", { tipo: "resolucoesRevelar" })).toBe("resolucoes-fechadas");
  });

  test("palpite fora das regras é recusado", () => {
    expect(motivo(distribuido, "s2", { tipo: "resolucoesPalpitar", palpites: {} })).toBe("acao-invalida");
    expect(motivo(aberto, "s2", { tipo: "resolucoesPalpitar", palpites: {} })).toBe("resolucoes-fechadas");
  });

  test("encerrar, ou voltar todos para a sala, acaba com a brincadeira", () => {
    expect(motivo(distribuido, "s2", { tipo: "resolucoesEncerrar" })).toBe("so-quem-conduz");
    expect(seguir([["s1", { tipo: "resolucoesEncerrar" }]], distribuido).resolucoes).toBeNull();
    expect(seguir([["s1", { tipo: "fecharHub" }]], distribuido).resolucoes).toBeNull();
    expect(motivo(tresNoHub, "s1", { tipo: "resolucoesEncerrar" })).toBe("resolucoes-fechadas");
  });
});

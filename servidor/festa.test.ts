import { describe, expect, test } from "vitest";
import { faltaEntender } from "../compartilhado/regras";
import { BRINCADEIRAS, type Acao, type Motivo, type Participante } from "../compartilhado/tipos";
import { aplicar, esgotarTempo, estadoInicial, pessoaDaSessao, proximoPrazo, visaoPublica, type EstadoFesta } from "./festa";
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
/** A pessoa desta sessão leu as regras de todas as brincadeiras e tocou em "Ok, entendi". */
const entendeu = (sessao: string): Passo[] => BRINCADEIRAS.map((brincadeira) => [sessao, { tipo: "entendi", brincadeira }]);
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

  test("lugar ocupado: outro aparelho não entra", () =>
    expect(motivo(comAnaPronta, "s2", { tipo: "entrar", pessoa: "ana" })).toBe("ocupado"));

  test("nem pedindo para assumir: o lugar continua com o primeiro aparelho", () => {
    const pedido = { tipo: "entrar", pessoa: "ana", assumir: true } as Acao;
    expect(motivo(comAnaPronta, "s2", pedido)).toBe("ocupado");
    expect(motivo(comHubAberto, "s2", pedido)).toBe("ocupado");
  });

  test("só depois que o primeiro aparelho sai é que outro entra no lugar", () => {
    const e = seguir(
      [
        ["s1", { tipo: "desfazer" }],
        ["s2", { tipo: "entrar", pessoa: "ana" }],
      ],
      comHubAberto,
    );
    expect(pessoaDaSessao(e, "s2")).toBe("ana");
    expect(pessoaDaSessao(e, "s1")).toBeNull();
  });

  test("com o hub aberto, quem está pronta não entra como outra pessoa", () =>
    expect(motivo(comHubAberto, "s1", { tipo: "entrar", pessoa: "beto" })).toBe("hub-aberto"));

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

  test("quem conduz só muda de aparelho saindo do primeiro, e continua conduzindo no novo", () => {
    expect(motivo(comHubAberto, "s2", { tipo: "entrar", pessoa: "ana" })).toBe("ocupado");
    const e = seguir(
      [
        ["s1", { tipo: "desfazer" }],
        ["s2", { tipo: "entrar", pessoa: "ana" }],
        ["s2", { tipo: "fecharHub" }],
      ],
      comHubAberto,
    );
    expect(e.fase).toBe("sala");
    expect(motivo(e, "s1", { tipo: "abrirHub" })).toBe("sem-lugar");
  });
});

describe("liberar o lugar de um jogador", () => {
  /** Ana (s1, conduz) pronta, Beto (s2) no lugar dele, brincadeiras abertas. */
  const aberto = seguir([["s1", { tipo: "abrirHub" }]], comAnaEBeto);
  const liberarBeto: Acao = { tipo: "liberarLugar", pessoa: "beto" };

  test("só quem conduz libera", () => {
    expect(motivo(aberto, "s2", { tipo: "liberarLugar", pessoa: "ana" })).toBe("so-quem-conduz");
    expect(motivo(aberto, "s9", liberarBeto)).toBe("sem-lugar");
  });

  test("o aparelho antigo perde o lugar, e a pessoa pode ser escolhida em outro", () => {
    const livre = seguir([["s1", liberarBeto]], aberto);
    expect(livre.lugares.beto).toBeUndefined();
    expect(pessoaDaSessao(livre, "s2")).toBeNull();
    expect(visaoPublica(livre, "s3", new Set(), P).pessoas.find((p) => p.id === "beto")?.entrou).toBe(false);
    expect(pessoaDaSessao(seguir([["s3", { tipo: "entrar", pessoa: "beto" }]], livre), "s3")).toBe("beto");
  });

  test("o amuleto da pessoa liberada volta a ficar livre", () => {
    const comUva = seguir(
      [
        ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
        ["s3", { tipo: "entrar", pessoa: "caio" }],
      ],
      aberto,
    );
    expect(motivo(comUva, "s3", { tipo: "escolherAmuleto", amuleto: "uva" })).toBe("amuleto-ocupado");
    expect(motivo(seguir([["s1", liberarBeto]], comUva), "s3", { tipo: "escolherAmuleto", amuleto: "uva" })).toBeNull();
  });

  test("lugar que já está livre continua livre; pessoa de fora da festa não existe", () => {
    expect(seguir([["s1", { tipo: "liberarLugar", pessoa: "caio" }]], aberto)).toEqual(aberto);
    expect(motivo(aberto, "s1", { tipo: "liberarLugar", pessoa: "zeca" })).toBe("pessoa-desconhecida");
  });

  test("quem conduz não libera o próprio lugar por aqui (para isso existe sair)", () =>
    expect(motivo(aberto, "s1", { tipo: "liberarLugar", pessoa: "ana" })).toBe("acao-invalida"));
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
      ...entendeu("s2"),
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
  /** O tempo da pergunta aberta acaba: é o jeito de a resposta aparecer sem ninguém ter respondido. */
  const esgotar = (estado: EstadoFesta): EstadoFesta => esgotarTempo(estado, estado.quiz?.prazo as number);
  const AVANCAR: Passo = ["s1", { tipo: "quizAvancar" }];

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
    const noFim = depois(esgotar(depois(esgotar(jogando), [AVANCAR])), [AVANCAR]);
    expect(noFim.quiz?.etapa).toBe("fim");
    // Para jogar de novo, quem joga confirma as regras outra vez.
    expect(recusa(noFim, "s1", { tipo: "quizComecar" })).toBe("faltam-entender");
    const deNovo: Passo[] = [["s2", { tipo: "entendi", brincadeira: "retrospectiva" }], ["s1", { tipo: "quizComecar" }]];
    expect(depois(noFim, deNovo).quiz?.etapa).toBe("pergunta");
  });

  test("mesmo com todos tendo respondido, a resposta não aparece sozinha: dá tempo de trocar", () => {
    const todos = depois(jogando, [
      ["s2", { tipo: "quizResponder", resposta: "4" }],
      ["s1", { tipo: "quizResponder", resposta: "4" }],
    ]);
    expect(visaoPublica(todos, "s1", new Set(), P).quiz).toMatchObject({ etapa: "pergunta", gabarito: null });
    const trocada = depois(todos, [["s2", { tipo: "quizResponder", resposta: "3" }]]);
    expect(visaoPublica(trocada, "s2", new Set(), P).quiz).toMatchObject({ etapa: "pergunta", minhaResposta: "3" });
    expect(visaoPublica(esgotar(trocada), "s1", new Set(), P).quiz).toMatchObject({
      etapa: "resposta",
      gabarito: "Março",
      acertaram: ["beto"],
    });
  });

  test("resposta fora do formato da pergunta, sem partida ou de quem não está pronto", () => {
    expect(recusa(jogando, "s2", { tipo: "quizResponder", resposta: "13" })).toBe("acao-invalida");
    expect(recusa(doisNoHub, "s2", { tipo: "quizResponder", resposta: "3" })).toBe("quiz-fechado");
    expect(recusa(jogando, "s9", { tipo: "quizResponder", resposta: "3" })).toBe("sem-lugar");
    const comCaio = depois(jogando, [["s3", { tipo: "entrar", pessoa: "caio" }]]);
    expect(recusa(comCaio, "s3", { tipo: "quizResponder", resposta: "3" })).toBe("avatar-incompleto");
  });

  test("quem conduz exibe a resposta, mas só depois que todos os prontos responderam", () => {
    expect(recusa(jogando, "s2", { tipo: "quizRevelar" })).toBe("so-quem-conduz");
    expect(recusa(jogando, "s1", { tipo: "quizRevelar" })).toBe("faltam-respostas");
    const um = depois(jogando, [["s1", { tipo: "quizResponder", resposta: "4" }]]);
    expect(recusa(um, "s1", { tipo: "quizRevelar" })).toBe("faltam-respostas");
    const todos = depois(um, [["s2", { tipo: "quizResponder", resposta: "3" }]]);
    expect(recusa(todos, "s2", { tipo: "quizRevelar" })).toBe("so-quem-conduz");
    const revelada = depois(todos, [["s1", { tipo: "quizRevelar" }]]);
    expect(revelada.quiz?.etapa).toBe("resposta");
    expect(visaoPublica(revelada, "s1", new Set(), P).quiz).toMatchObject({ gabarito: "Março", acertaram: ["beto"] });
    expect(recusa(revelada, "s2", { tipo: "quizAvancar" })).toBe("so-quem-conduz");
    expect(recusa(revelada, "s1", { tipo: "quizRevelar" })).toBe("quiz-fechado");
    const segunda = depois(revelada, [["s1", { tipo: "quizAvancar" }]]);
    expect(visaoPublica(segunda, "s2", new Set(), P).quiz).toMatchObject({ rodada: 2, etapa: "pergunta" });
  });

  test("liberar o lugar de quem sumiu: os acertos dela continuam, e ela deixa de segurar a resposta", () => {
    const comBetoCerto = depois(jogando, [["s2", { tipo: "quizResponder", resposta: "3" }]]);
    const semBeto = depois(comBetoCerto, [["s1", { tipo: "liberarLugar", pessoa: "beto" }]]);
    expect(visaoPublica(esgotar(semBeto), "s1", new Set(), P).quiz?.placar).toContainEqual({ pessoa: "beto", pontos: 1 });

    const soAna = depois(jogando, [["s1", { tipo: "quizResponder", resposta: "4" }]]);
    expect(recusa(soAna, "s1", { tipo: "quizRevelar" })).toBe("faltam-respostas");
    const liberado = depois(soAna, [["s1", { tipo: "liberarLugar", pessoa: "beto" }]]);
    expect(recusa(liberado, "s1", { tipo: "quizRevelar" })).toBeNull();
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
    const segunda = depois(esgotar(jogando), [AVANCAR]);
    expect(segunda.quiz?.prazo).toBe(31_000);
    const maisTarde = aplicar(
      esgotar(jogando),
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
    const revelada = esgotar(jogando);
    expect(esgotarTempo(revelada, 99_000)).toBe(revelada);
  });

  describe("validar uma resposta digitada", () => {
    const DIGITADAS = [
      { tipo: "texto" as const, texto: "Qual filme?", imagem: null, opcoes: null, respostas: ["O Agente Secreto"] },
      ...PERGUNTAS,
    ];
    const comecada = agir(doisNoHub, "s1", { tipo: "quizComecar" }, DIGITADAS);
    if (!comecada.ok) throw new Error("a partida de teste não começou");
    /** A Ana acertou, o app recusou a resposta do Beto, e a Ana (que conduz) exibiu a resposta. */
    const revelada = depois(comecada.estado, [
      ["s1", { tipo: "quizResponder", resposta: "o agente secreto" }],
      ["s2", { tipo: "quizResponder", resposta: "agente secreto do Wagner Moura" }],
      ["s1", { tipo: "quizRevelar" }],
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

describe("vencedores no painel de brincadeiras", () => {
  const PERGUNTAS = [
    { tipo: "mes" as const, texto: "Quando foi?", imagem: null, opcoes: null, respostas: ["3"] },
    { tipo: "opcoes" as const, texto: "Quem foi?", imagem: null, opcoes: ["Ana", "Beto"], respostas: ["Beto"] },
  ];
  const doisNoHub = seguir(
    [
      ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
      ["s2", { tipo: "escolherCor", cor: "azul" }],
      ["s2", { tipo: "confirmar" }],
      ["s1", { tipo: "abrirHub" }],
      ...entendeu("s2"),
    ],
    comAnaEBeto,
  );
  const depois = (estado: EstadoFesta, passos: Passo[]): EstadoFesta =>
    passos.reduce((e, [sessao, acao]) => {
      const r = aplicar(e, sessao, acao, P, { sorteadas: PERGUNTAS, agora: 1_000 });
      if (!r.ok) throw new Error(`${acao.tipo} falhou: ${r.motivo}`);
      return r.estado;
    }, estado);
  /** Uma partida inteira do quiz: o Beto acerta a primeira, ninguém acerta a segunda. */
  const ateOFim: Passo[] = [
    ["s1", { tipo: "quizComecar" }],
    ["s1", { tipo: "quizResponder", resposta: "4" }],
    ["s2", { tipo: "quizResponder", resposta: "3" }],
    ["s1", { tipo: "quizRevelar" }],
    ["s1", { tipo: "quizAvancar" }],
    ["s1", { tipo: "quizResponder", resposta: "Ana" }],
    ["s2", { tipo: "quizResponder", resposta: "Ana" }],
    ["s1", { tipo: "quizRevelar" }],
  ];
  const ver = (e: EstadoFesta) => visaoPublica(e, "s2", new Set(), P).campeoes;

  test("a festa começa sem vencedor nenhum", () => {
    expect(estadoInicial().campeoes).toEqual({});
    expect(ver(doisNoHub)).toEqual({});
  });

  test("antes do resultado ninguém aparece como vencedor", () =>
    expect(ver(depois(doisNoHub, ateOFim))).toEqual({}));

  test("chegando ao resultado do quiz, quem ganhou fica guardado, e continua lá de volta às brincadeiras", () => {
    const noFim = depois(doisNoHub, [...ateOFim, ["s1", { tipo: "quizAvancar" }]]);
    expect(noFim.quiz?.etapa).toBe("fim");
    expect(ver(noFim)).toEqual({ retrospectiva: ["beto"] });
    const noPainel = depois(noFim, [["s1", { tipo: "quizEncerrar" }]]);
    expect(noPainel.quiz).toBeNull();
    expect(ver(noPainel)).toEqual({ retrospectiva: ["beto"] });
    expect(ver(depois(noPainel, [["s1", { tipo: "fecharHub" }]]))).toEqual({ retrospectiva: ["beto"] });
  });

  test("partida encerrada antes do resultado não tem vencedor, e não apaga o da partida anterior", () => {
    expect(ver(depois(doisNoHub, [...ateOFim, ["s1", { tipo: "quizEncerrar" }]]))).toEqual({});
    const jogada = depois(doisNoHub, [...ateOFim, ["s1", { tipo: "quizAvancar" }], ["s1", { tipo: "quizEncerrar" }]]);
    const outraPelaMetade = depois(jogada, [
      ["s2", { tipo: "entendi", brincadeira: "retrospectiva" }],
      ["s1", { tipo: "quizComecar" }],
      ["s1", { tipo: "quizEncerrar" }],
    ]);
    expect(ver(outraPelaMetade)).toEqual({ retrospectiva: ["beto"] });
  });

  test("recomeçar a festa apaga os vencedores", () => {
    const noFim = depois(doisNoHub, [...ateOFim, ["s1", { tipo: "quizAvancar" }]]);
    expect(depois(noFim, [["s1", { tipo: "recomecar" }]]).campeoes).toEqual({});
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
      ...entendeu("s2"),
      ...entendeu("s3"),
    ],
    comAnaEBeto,
  );
  const tudo = (quem: string): Acao => ({
    tipo: "resolucoesEscrever",
    resolucoes: [`${quem} resolve 1`, `${quem} resolve 2`, `${quem} resolve 3`],
    desejos: [`${quem} deseja 1`, `${quem} deseja 2`, `${quem} deseja 3`],
    palavra: `palavra-${quem}`,
  });
  const SESSAO: Record<string, string> = { ana: "s1", beto: "s2", caio: "s3" };
  const aberto = seguir([["s1", { tipo: "resolucoesComecar" }]], tresNoHub);
  const escrito = seguir([["s1", tudo("ana")], ["s2", tudo("beto")], ["s3", tudo("caio")]], aberto);
  /** Liberada no instante 1000, com 15 s por votação. */
  const liberadoEm = (agora: number): EstadoFesta => {
    const r = aplicar(escrito, "s1", { tipo: "resolucoesLiberar" }, P, { agora });
    if (!r.ok) throw new Error("a votação de teste não foi liberada");
    return r.estado;
  };
  const liberado = liberadoEm(1_000);
  const ver = (e: EstadoFesta, sessao: string, agora = 1_000) => visaoPublica(e, sessao, new Set(), P, agora).resolucoes;
  /** Quem escreveu a carta da mesa (só as regras sabem). */
  const autorDaMesa = (e: EstadoFesta): string => e.resolucoes?.cartas[e.resolucoes.vez]?.autores[0] as string;
  /** Todos os que podem votam em quem escreveu. */
  const todosAcertam = (e: EstadoFesta, agora = 2_000): EstadoFesta => {
    const autor = autorDaMesa(e);
    return ["ana", "beto", "caio"]
      .filter((p) => p !== autor)
      .reduce((atual, p) => {
        const r = aplicar(atual, SESSAO[p] as string, { tipo: "resolucoesVotar", em: autor }, P, { agora });
        if (!r.ok) throw new Error(`o voto de ${p} foi recusado: ${r.motivo}`);
        return r.estado;
      }, e);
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

  test("cada pessoa pronta entrega resoluções, desejos e palavra; as outras só sabem que ela entregou", () => {
    const e = seguir([["s2", tudo("beto")]], aberto);
    expect(ver(e, "s2")).toMatchObject({ escreveram: ["beto"], minhas: { palavra: "palavra-beto" } });
    expect(JSON.stringify(ver(e, "s1"))).not.toContain("beto resolve");
    expect(motivo(aberto, "s2", { ...tudo("beto"), palavra: "duas palavras" } as Acao)).toBe("acao-invalida");
    expect(motivo(aberto, "s9", tudo("x"))).toBe("sem-lugar");
    expect(motivo(tresNoHub, "s2", tudo("beto"))).toBe("resolucoes-fechadas");
    expect(motivo(liberado, "s2", tudo("beto"))).toBe("resolucoes-fechadas");
  });

  test("só quem conduz libera a votação, e precisa de pelo menos duas pessoas", () => {
    expect(motivo(escrito, "s2", { tipo: "resolucoesLiberar" })).toBe("so-quem-conduz");
    const sozinha = seguir([["s1", tudo("ana")]], aberto);
    expect(motivo(sozinha, "s1", { tipo: "resolucoesLiberar" })).toBe("faltam-autores");
    expect(motivo(liberado, "s1", { tipo: "resolucoesLiberar" })).toBe("resolucoes-fechadas");
  });

  test("liberada, a primeira carta abre para todos com 15 segundos de votação", () => {
    expect(ver(liberado, "s2")).toMatchObject({
      etapa: "votar",
      naMesa: { numero: 1, total: 21, tipo: "resolucao", restaMs: 15_000, votaram: [], autores: null },
    });
    expect(ver(liberado, "s2", 11_000)?.naMesa?.restaMs).toBe(5_000);
  });

  test("o voto de cada um é guardado; com o último voto, quem escreveu aparece", () => {
    const autor = autorDaMesa(liberado);
    const [a, b] = ["ana", "beto", "caio"].filter((p) => p !== autor) as [string, string];
    const um = aplicar(liberado, SESSAO[a] as string, { tipo: "resolucoesVotar", em: autor }, P, { agora: 2_000 });
    if (!um.ok) throw new Error("o voto foi recusado");
    expect(ver(um.estado, SESSAO[a] as string)?.naMesa).toMatchObject({ votaram: [a], meuVoto: autor, autores: null });
    expect(ver(um.estado, SESSAO[b] as string)?.naMesa).toMatchObject({ votaram: [a], meuVoto: null });
    const dois = aplicar(um.estado, SESSAO[b] as string, { tipo: "resolucoesVotar", em: a }, P, { agora: 3_000 });
    if (!dois.ok) throw new Error("o voto foi recusado");
    expect(ver(dois.estado, "s1")).toMatchObject({ etapa: "revelar", naMesa: { autores: [autor], acertaram: [a], restaMs: null } });
  });

  test("voto fora das regras é recusado", () => {
    const autor = autorDaMesa(liberado);
    const outro = ["ana", "beto", "caio"].find((p) => p !== autor) as string;
    /** Dentro do tempo da votação (o relógio de `motivo` é o de agora, muito depois do prazo). */
    const noTempo = (sessao: string, em: string) => {
      const r = aplicar(liberado, sessao, { tipo: "resolucoesVotar", em }, P, { agora: 2_000 });
      return r.ok ? null : r.motivo;
    };
    expect(noTempo(SESSAO[autor] as string, outro)).toBe("acao-invalida");
    expect(noTempo(SESSAO[outro] as string, outro)).toBe("acao-invalida");
    expect(noTempo(SESSAO[outro] as string, "zeca")).toBe("acao-invalida");
    expect(noTempo(SESSAO[outro] as string, autor)).toBeNull();
    expect(noTempo("s9", autor)).toBe("sem-lugar");
    expect(motivo(aberto, "s2", { tipo: "resolucoesVotar", em: "ana" })).toBe("resolucoes-fechadas");
    expect(motivo(todosAcertam(liberado), "s2", { tipo: "resolucoesVotar", em: "ana" })).toBe("resolucoes-fechadas");
  });

  test("depois dos 15 segundos o voto não entra mais, e o relógio do servidor revela a carta", () => {
    const autor = autorDaMesa(liberado);
    const outro = ["ana", "beto", "caio"].find((p) => p !== autor) as string;
    const tarde = aplicar(liberado, SESSAO[outro] as string, { tipo: "resolucoesVotar", em: autor }, P, { agora: 16_000 });
    expect(tarde).toMatchObject({ ok: false, motivo: "resolucoes-fechadas" });
    expect(esgotarTempo(liberado, 15_999)).toBe(liberado);
    const esgotado = esgotarTempo(liberado, 16_000);
    expect(ver(esgotado, "s2")).toMatchObject({ etapa: "revelar", naMesa: { autores: [autor], acertaram: [], votaram: [] } });
    expect(esgotarTempo(esgotado, 99_000)).toBe(esgotado);
  });

  test("dá para mudar o tempo de cada votação", () => {
    const r = aplicar(escrito, "s1", { tipo: "resolucoesLiberar" }, P, { agora: 0, tempoDeVotoMs: 200 });
    if (!r.ok) throw new Error("a votação de teste não foi liberada");
    expect(ver(r.estado, "s2", 0)?.naMesa?.restaMs).toBe(200);
  });

  test("só quem conduz passa para a próxima carta, que abre com o tempo cheio; depois da última vem o resultado", () => {
    const revelada = todosAcertam(liberado);
    expect(motivo(liberado, "s1", { tipo: "resolucoesAvancar" })).toBe("resolucoes-fechadas");
    expect(motivo(revelada, "s2", { tipo: "resolucoesAvancar" })).toBe("so-quem-conduz");
    const segunda = aplicar(revelada, "s1", { tipo: "resolucoesAvancar" }, P, { agora: 50_000 });
    if (!segunda.ok) throw new Error("não passou para a próxima");
    expect(ver(segunda.estado, "s2", 50_000)).toMatchObject({ etapa: "votar", naMesa: { numero: 2, restaMs: 15_000, votaram: [] } });

    let e = revelada;
    for (let i = 1; i < 21; i++) e = todosAcertam(seguir([["s1", { tipo: "resolucoesAvancar" }]], e), Date.now());
    const fim = seguir([["s1", { tipo: "resolucoesAvancar" }]], e);
    expect(ver(fim, "s2")).toMatchObject({ etapa: "fim", naMesa: null });
    expect(ver(fim, "s2")?.placar).toEqual([
      { pessoa: "ana", pontos: 14 },
      { pessoa: "beto", pontos: 14 },
      { pessoa: "caio", pontos: 14 },
    ]);
    expect(ver(fim, "s2")?.vencedores).toEqual(["ana", "beto", "caio"]);
    expect(fim.campeoes).toEqual({ resolucoes: ["ana", "beto", "caio"] });
    expect(visaoPublica(fim, "s2", new Set(), P).campeoes).toEqual({ resolucoes: ["ana", "beto", "caio"] });
    expect(seguir([["s1", { tipo: "resolucoesEncerrar" }]], fim).campeoes).toEqual({ resolucoes: ["ana", "beto", "caio"] });
    expect(e.campeoes).toEqual({});
  });

  test("encerrar, ou voltar todos para a sala, acaba com a brincadeira", () => {
    expect(motivo(liberado, "s2", { tipo: "resolucoesEncerrar" })).toBe("so-quem-conduz");
    expect(seguir([["s1", { tipo: "resolucoesEncerrar" }]], liberado).resolucoes).toBeNull();
    expect(seguir([["s1", { tipo: "fecharHub" }]], liberado).resolucoes).toBeNull();
    expect(motivo(tresNoHub, "s1", { tipo: "resolucoesEncerrar" })).toBe("resolucoes-fechadas");
  });
});

describe("leilão", () => {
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
      ...entendeu("s2"),
      ...entendeu("s3"),
    ],
    comAnaEBeto,
  );
  /** Começa no instante 1000, com a carta das 7 ondas primeiro e uma carta de azar em segundo. */
  const comecado = ((): EstadoFesta => {
    const r = aplicar(tresNoHub, "s1", { tipo: "leilaoComecar" }, P, { agora: 1_000 });
    if (!r.ok || r.estado.leilao === null) throw new Error("o leilão de teste não começou");
    const resto = r.estado.leilao.ordem.filter((c) => c !== "ondas" && c !== "onda-cortada");
    return { ...r.estado, leilao: { ...r.estado.leilao, ordem: ["ondas", "onda-cortada", ...resto] } };
  })();
  const noTempo = (e: EstadoFesta, sessao: string, acao: Acao, agora = 2_000) =>
    aplicar(e, sessao, acao, P, { agora, aleatorio: () => 0 });
  const depois = (e: EstadoFesta, passos: Passo[], agora = 2_000): EstadoFesta =>
    passos.reduce((atual, [sessao, acao]) => {
      const r = noTempo(atual, sessao, acao, agora);
      if (!r.ok) throw new Error(`${acao.tipo} falhou: ${r.motivo}`);
      return r.estado;
    }, e);
  const recusa = (e: EstadoFesta, sessao: string, acao: Acao, agora = 2_000) => {
    const r = noTempo(e, sessao, acao, agora);
    return r.ok ? null : r.motivo;
  };
  const ver = (e: EstadoFesta, sessao: string, agora = 2_000) => visaoPublica(e, sessao, new Set(), P, agora).leilao;
  const lance = (valor: number): Acao => ({ tipo: "leilaoLance", valor });
  const todosDaoLance: Passo[] = [
    ["s1", lance(100)],
    ["s2", lance(300)],
    ["s3", lance(50)],
  ];

  test("a festa começa sem leilão", () => {
    expect(estadoInicial().leilao).toBeNull();
    expect(ver(tresNoHub, "s1")).toBeNull();
  });

  test("só quem conduz começa, só com as brincadeiras abertas e com pelo menos duas pessoas prontas", () => {
    expect(recusa(tresNoHub, "s2", { tipo: "leilaoComecar" })).toBe("so-quem-conduz");
    expect(recusa(comAnaPronta, "s1", { tipo: "leilaoComecar" })).toBe("leilao-fechado");
    expect(recusa(comHubAberto, "s1", { tipo: "leilaoComecar" })).toBe("faltam-jogadores");
  });

  test("uma brincadeira de cada vez", () => {
    const pergunta = { tipo: "mes" as const, texto: "Quando?", imagem: null, opcoes: null, respostas: ["3"] };
    const comQuiz = aplicar(tresNoHub, "s1", { tipo: "quizComecar" }, P, { sorteadas: [pergunta] });
    if (!comQuiz.ok) throw new Error("o quiz de teste não começou");
    expect(recusa(comQuiz.estado, "s1", { tipo: "leilaoComecar" })).toBe("leilao-fechado");
    const comResolucoes = seguir([["s1", { tipo: "resolucoesComecar" }]], tresNoHub);
    expect(recusa(comResolucoes, "s1", { tipo: "leilaoComecar" })).toBe("leilao-fechado");
    expect(recusa(comecado, "s1", { tipo: "leilaoComecar" })).toBe("leilao-fechado");
    expect(recusa(comecado, "s1", { tipo: "resolucoesComecar" })).toBe("resolucoes-fechadas");
    expect(aplicar(comecado, "s1", { tipo: "quizComecar" }, P, { sorteadas: [pergunta] })).toMatchObject({ ok: false, motivo: "quiz-fechado" });
  });

  test("começado: jogam os que estão prontos, cada um com mil reais, e a primeira carta abre com 30 segundos", () => {
    expect(ver(comecado, "s2")).toMatchObject({
      etapa: "lance",
      rodada: 1,
      total: 12,
      jogadores: ["ana", "beto", "caio"],
      carta: "ondas",
      restaMs: 29_000,
      meuSaldo: 1000,
      deramLance: [],
    });
    expect(ver(comecado, "s2", 11_000)?.restaMs).toBe(20_000);
  });

  test("o lance de cada um fica em segredo; os outros só sabem que ele foi dado", () => {
    const e = depois(comecado, [["s2", lance(320)]]);
    expect(ver(e, "s2")).toMatchObject({ meuLance: 320, deramLance: ["beto"] });
    expect(ver(e, "s1")).toMatchObject({ meuLance: null, deramLance: ["beto"] });
    expect(JSON.stringify(ver(e, "s1"))).not.toContain("320");
  });

  test("lance fora das regras é recusado", () => {
    expect(recusa(comecado, "s2", lance(1001))).toBe("acao-invalida");
    expect(recusa(comecado, "s2", lance(-5))).toBe("acao-invalida");
    expect(recusa(comecado, "s2", lance(12))).toBe("acao-invalida");
    expect(recusa(comecado, "s9", lance(10))).toBe("sem-lugar");
    expect(recusa(tresNoHub, "s2", lance(10))).toBe("leilao-fechado");
    expect(recusa(comecado, "s2", lance(10), 31_000)).toBe("leilao-fechado");
    expect(recusa(depois(comecado, [...todosDaoLance, ["s1", { tipo: "leilaoRevelar" }]]), "s2", lance(10))).toBe("leilao-fechado");
  });

  test("quem conduz revela os lances, mas só depois que todos os jogadores presentes deram lance", () => {
    expect(recusa(comecado, "s2", { tipo: "leilaoRevelar" })).toBe("so-quem-conduz");
    expect(recusa(comecado, "s1", { tipo: "leilaoRevelar" })).toBe("faltam-lances");
    const dois = depois(comecado, [["s1", lance(100)], ["s2", lance(300)]]);
    expect(recusa(dois, "s1", { tipo: "leilaoRevelar" })).toBe("faltam-lances");
    // Quem foi liberado do lugar deixa de segurar a revelação.
    expect(recusa(depois(dois, [["s1", { tipo: "liberarLugar", pessoa: "caio" }]]), "s1", { tipo: "leilaoRevelar" })).toBeNull();
    const revelado = depois(dois, [["s3", lance(50)], ["s1", { tipo: "leilaoRevelar" }]]);
    expect(ver(revelado, "s3")).toMatchObject({ etapa: "revelar", arremate: { dono: "beto", sorteio: false }, meuSaldo: 1000 });
    expect(ver(revelado, "s2")).toMatchObject({ meuSaldo: 700, minhasCartas: ["ondas"] });
    expect(recusa(revelado, "s1", { tipo: "leilaoRevelar" })).toBe("leilao-fechado");
  });

  test("passados os 30 segundos, o relógio do servidor revela com os lances que houver", () => {
    const um = depois(comecado, [["s3", lance(40)]]);
    expect(esgotarTempo(um, 30_999)).toBe(um);
    const esgotado = esgotarTempo(um, 31_000);
    expect(ver(esgotado, "s1")).toMatchObject({ etapa: "revelar", arremate: { dono: "caio" } });
    expect(esgotarTempo(esgotado, 99_000)).toBe(esgotado);
  });

  test("empate: quem conduz revela, e abre o desempate com mais 30 segundos só para quem empatou", () => {
    const empate = depois(comecado, [["s1", lance(200)], ["s2", lance(200)], ["s3", lance(50)], ["s1", { tipo: "leilaoRevelar" }]], 5_000);
    expect(ver(empate, "s3", 5_000)).toMatchObject({
      etapa: "lance",
      restaMs: 30_000,
      desempate: { entre: ["ana", "beto"], valor: 200, numero: 1 },
      deramLance: [],
      meuSaldo: 1000,
    });
    expect(recusa(empate, "s3", lance(500), 6_000)).toBe("acao-invalida");
    expect(recusa(empate, "s2", lance(150), 6_000)).toBe("acao-invalida");
    expect(recusa(empate, "s1", { tipo: "leilaoRevelar" }, 6_000)).toBe("faltam-lances");
    // Só os empatados precisam dar lance para quem conduz poder revelar.
    const decidido = depois(empate, [["s1", lance(200)], ["s2", lance(260)], ["s1", { tipo: "leilaoRevelar" }]], 6_000);
    expect(ver(decidido, "s2")).toMatchObject({ etapa: "revelar", arremate: { dono: "beto", desempates: 1, sorteio: false }, meuSaldo: 740 });
  });

  test("empate quando o tempo acaba: o relógio abre o desempate e, sem ninguém aumentar, sorteia na vez seguinte", () => {
    const dois = depois(comecado, [["s1", lance(200)], ["s2", lance(200)]]);
    const empate = esgotarTempo(dois, 31_000, () => 0);
    expect(empate.leilao).toMatchObject({ etapa: "lance", prazo: 61_000 });
    expect(proximoPrazo(empate)).toBe(61_000);
    expect(esgotarTempo(empate, 60_999, () => 0)).toBe(empate);
    const fim = esgotarTempo(empate, 61_000, () => 0);
    expect(ver(fim, "s1")).toMatchObject({ etapa: "revelar", arremate: { dono: "ana", sorteio: true, desempates: 1 }, meuSaldo: 800 });
    // O tempo do desempate segue o que o servidor foi mandado usar.
    expect(esgotarTempo(dois, 31_000, () => 0, 500).leilao?.prazo).toBe(31_500);
  });

  test("só quem conduz passa para a próxima carta, que abre com o tempo cheio", () => {
    const revelado = depois(comecado, [...todosDaoLance, ["s1", { tipo: "leilaoRevelar" }]]);
    expect(recusa(comecado, "s1", { tipo: "leilaoAvancar" })).toBe("leilao-fechado");
    expect(recusa(revelado, "s2", { tipo: "leilaoAvancar" })).toBe("so-quem-conduz");
    const segunda = depois(revelado, [["s1", { tipo: "leilaoAvancar" }]], 50_000);
    expect(ver(segunda, "s2", 50_000)).toMatchObject({ etapa: "lance", rodada: 2, carta: "onda-cortada", restaMs: 30_000, arremate: null });
  });

  test("depois da última carta vem o resultado, e quem ganhou fica guardado para o painel", () => {
    let e = depois(comecado, [...todosDaoLance, ["s1", { tipo: "leilaoRevelar" }]]);
    // Sem lance nenhum, as cartas de azar empatam em zero: o relógio passa pelo desempate até revelar.
    let relogio = 10 ** 12;
    for (let i = 1; i < 12; i++) {
      e = depois(e, [["s1", { tipo: "leilaoAvancar" }]]);
      // No máximo dois fechamentos por carta: o desempate em zero e o sorteio.
      for (let vezes = 0; vezes < 2 && e.leilao?.etapa === "lance"; vezes++) e = esgotarTempo(e, (relogio += 10 ** 6));
      expect(e.leilao?.etapa).toBe("revelar");
    }
    expect(e.campeoes).toEqual({});
    const fim = depois(e, [["s1", { tipo: "leilaoAvancar" }]]);
    const v = ver(fim, "s3");
    expect(v).toMatchObject({ etapa: "fim", carta: null });
    // O Beto gastou 300 e é o mais pobre: está fora, com as 7 ondas e tudo.
    expect(v?.final?.find((l) => l.pessoa === "beto")).toMatchObject({ saldo: 700, eliminada: true });
    expect(fim.campeoes).toEqual({ leilao: v?.vencedores });
    expect(visaoPublica(depois(fim, [["s1", { tipo: "leilaoEncerrar" }]]), "s2", new Set(), P).campeoes).toEqual({ leilao: v?.vencedores });
  });

  test("encerrar, ou voltar todos para a sala, acaba com o leilão", () => {
    expect(recusa(comecado, "s2", { tipo: "leilaoEncerrar" })).toBe("so-quem-conduz");
    expect(depois(comecado, [["s1", { tipo: "leilaoEncerrar" }]]).leilao).toBeNull();
    expect(depois(comecado, [["s1", { tipo: "fecharHub" }]]).leilao).toBeNull();
    expect(recusa(tresNoHub, "s1", { tipo: "leilaoEncerrar" })).toBe("leilao-fechado");
  });
});

describe("ler as regras: Ok, entendi", () => {
  const SORTEADAS: Pergunta[] = [{ tipo: "mes", texto: "Quando foi?", imagem: null, opcoes: null, respostas: ["3"] }];
  /** Ana (s1, conduz), Beto (s2) e Caio (s3) prontos, com as brincadeiras abertas e ninguém tendo lido regra nenhuma. */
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
  const comecar = (estado: EstadoFesta, tipo: "quizComecar" | "resolucoesComecar" | "leilaoComecar") =>
    aplicar(estado, "s1", { tipo }, P, { sorteadas: SORTEADAS, agora: 1_000 });
  const recusa = (estado: EstadoFesta, tipo: "quizComecar" | "resolucoesComecar" | "leilaoComecar"): Motivo | null => {
    const r = comecar(estado, tipo);
    return r.ok ? null : r.motivo;
  };
  const ENTENDI_LEILAO: Acao = { tipo: "entendi", brincadeira: "leilao" };

  test("a festa começa sem ninguém ter entendido nada", () => {
    expect(estadoInicial().entenderam).toEqual({});
    expect(visaoPublica(tresNoHub, "s2", new Set(), P).entenderam).toEqual({});
  });

  test("quem conduz não começa brincadeira nenhuma enquanto alguém pronto não tocou em Ok, entendi", () => {
    for (const tipo of ["quizComecar", "resolucoesComecar", "leilaoComecar"] as const) {
      expect(recusa(tresNoHub, tipo)).toBe("faltam-entender");
    }
    const soOBeto = seguir([["s2", ENTENDI_LEILAO]], tresNoHub);
    expect(recusa(soOBeto, "leilaoComecar")).toBe("faltam-entender");
  });

  test("com todos os outros tendo tocado, começa; quem conduz não precisa tocar", () => {
    const todos = seguir([["s2", ENTENDI_LEILAO], ["s3", ENTENDI_LEILAO]], tresNoHub);
    expect(todos.entenderam).toEqual({ leilao: ["beto", "caio"] });
    expect(recusa(todos, "leilaoComecar")).toBeNull();
  });

  test("cada brincadeira tem a sua lista: entender o leilão não libera o quiz nem as resoluções", () => {
    const todos = seguir([["s2", ENTENDI_LEILAO], ["s3", ENTENDI_LEILAO]], tresNoHub);
    expect(recusa(todos, "quizComecar")).toBe("faltam-entender");
    expect(recusa(todos, "resolucoesComecar")).toBe("faltam-entender");
  });

  test("todos os celulares ficam sabendo quem já tocou", () => {
    const soOBeto = seguir([["s2", ENTENDI_LEILAO]], tresNoHub);
    expect(visaoPublica(soOBeto, "s3", new Set(), P).entenderam).toEqual({ leilao: ["beto"] });
  });

  test("tocar duas vezes conta uma só", () => {
    const duas = seguir([["s2", ENTENDI_LEILAO], ["s2", ENTENDI_LEILAO]], tresNoHub);
    expect(duas.entenderam.leilao).toEqual(["beto"]);
  });

  test("só entende quem tem lugar, está pronto e com as brincadeiras abertas", () => {
    expect(motivo(tresNoHub, "s9", ENTENDI_LEILAO)).toBe("sem-lugar");
    expect(motivo(comHubAberto, "s2", ENTENDI_LEILAO)).toBe("sem-lugar");
    const betoSemAvatar = seguir([["s1", { tipo: "abrirHub" }]], comAnaEBeto);
    expect(motivo(betoSemAvatar, "s2", ENTENDI_LEILAO)).toBe("avatar-incompleto");
    expect(motivo(comAnaPronta, "s1", ENTENDI_LEILAO)).toBe("acao-invalida");
  });

  test("quem ainda não está pronto não segura o começo", () => {
    // O Caio entrou, mas ainda escolhe o avatar.
    const caioEscolhendo = seguir(
      [
        ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
        ["s2", { tipo: "escolherCor", cor: "azul" }],
        ["s2", { tipo: "confirmar" }],
        ["s3", { tipo: "entrar", pessoa: "caio" }],
        ["s1", { tipo: "abrirHub" }],
        ["s2", ENTENDI_LEILAO],
      ],
      comAnaEBeto,
    );
    expect(recusa(caioEscolhendo, "leilaoComecar")).toBeNull();
  });

  test("quem fica pronto depois também precisa tocar", () => {
    const caioChegou = seguir(
      [
        ["s2", { tipo: "escolherAmuleto", amuleto: "uva" }],
        ["s2", { tipo: "escolherCor", cor: "azul" }],
        ["s2", { tipo: "confirmar" }],
        ["s1", { tipo: "abrirHub" }],
        ["s2", ENTENDI_LEILAO],
        ["s3", { tipo: "entrar", pessoa: "caio" }],
        ["s3", { tipo: "escolherAmuleto", amuleto: "ondas" }],
        ["s3", { tipo: "escolherCor", cor: "verde" }],
        ["s3", { tipo: "confirmar" }],
      ],
      comAnaEBeto,
    );
    expect(recusa(caioChegou, "leilaoComecar")).toBe("faltam-entender");
    expect(recusa(seguir([["s3", ENTENDI_LEILAO]], caioChegou), "leilaoComecar")).toBeNull();
  });

  test("liberar o lugar de quem não tocou deixa a brincadeira começar", () => {
    const soOBeto = seguir([["s2", ENTENDI_LEILAO]], tresNoHub);
    expect(recusa(seguir([["s1", { tipo: "liberarLugar", pessoa: "caio" }]], soOBeto), "leilaoComecar")).toBeNull();
  });

  test("começar a brincadeira zera a lista dela, e só a dela", () => {
    const todos = seguir([...entendeu("s2"), ...entendeu("s3")], tresNoHub);
    for (const [tipo, brincadeira] of [
      ["quizComecar", "retrospectiva"],
      ["resolucoesComecar", "resolucoes"],
      ["leilaoComecar", "leilao"],
    ] as const) {
      const r = comecar(todos, tipo);
      if (!r.ok) throw new Error(`${tipo} falhou: ${r.motivo}`);
      const sobrou = BRINCADEIRAS.filter((b) => (r.estado.entenderam[b] ?? []).length > 0);
      expect(sobrou).toEqual(BRINCADEIRAS.filter((b) => b !== brincadeira));
    }
  });

  test("brincadeira que nem começou (sem perguntas, por exemplo) não zera a lista", () => {
    const todos = seguir([...entendeu("s2"), ...entendeu("s3")], tresNoHub);
    const r = aplicar(todos, "s1", { tipo: "quizComecar" }, P, { sorteadas: [] });
    expect(r).toEqual({ ok: false, motivo: "sem-perguntas" });
  });

  test("recomeçar a festa apaga quem entendeu", () => {
    const todos = seguir([...entendeu("s2"), ["s1", { tipo: "recomecar" }]], tresNoHub);
    expect(todos.entenderam).toEqual({});
  });

  test("quem falta: os prontos que não conduzem e ainda não tocaram, na ordem da lista", () => {
    const gente = [
      { id: "ana", conduz: true, pronta: true },
      { id: "beto", conduz: false, pronta: true },
      { id: "caio", conduz: false, pronta: true },
      { id: "duda", conduz: false, pronta: false },
    ];
    expect(faltaEntender(gente, undefined)).toEqual(["beto", "caio"]);
    expect(faltaEntender(gente, ["caio", "duda"])).toEqual(["beto"]);
    expect(faltaEntender(gente, ["beto", "caio"])).toEqual([]);
    expect(faltaEntender([gente[0] as (typeof gente)[number]], [])).toEqual([]);
  });
});

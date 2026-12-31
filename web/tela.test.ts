import { expect, test } from "vitest";
import type { EstadoPublico, Fase, PessoaPublica } from "../compartilhado/tipos";
import { localInicial, telaAtual, type Local } from "./tela";

const L: Local = { passo: "amuleto", editando: false };

function estado(fase: Fase, eu: Partial<PessoaPublica> | null): EstadoPublico {
  const ana: PessoaPublica = {
    id: "ana",
    nome: "Ana",
    artigo: "a",
    foto: null,
    conduz: true,
    entrou: eu !== null,
    amuleto: null,
    cor: null,
    pronta: false,
    ausente: false,
    ...eu,
  };
  return { fase, voce: eu === null ? null : "ana", pessoas: [ana], quiz: null, resolucoes: null, leilao: null, campeoes: {}, entenderam: {} };
}

const pronta = { amuleto: "roma", cor: "rosa", pronta: true } as const;
const prontaNaSala = estado("sala", pronta);
const prontaNoHub = estado("hub", pronta);

test("sem chave", () => expect(telaAtual("sem-chave", null, L)).toBe("sem-chave"));
test("sem chave vence até um estado antigo", () => expect(telaAtual("sem-chave", prontaNoHub, L)).toBe("sem-chave"));
test("sem estado ainda", () => expect(telaAtual("conectando", null, L)).toBe("carregando"));
test("sem lugar", () => expect(telaAtual("ligada", estado("sala", null), L)).toBe("quem"));
test("sem lugar com o hub aberto também escolhe quem é", () =>
  expect(telaAtual("ligada", estado("hub", null), L)).toBe("quem"));
test("entrou e ainda não está pronta: segue o passo local", () => {
  expect(telaAtual("ligada", estado("sala", {}), { passo: "amuleto", editando: false })).toBe("amuleto");
  expect(telaAtual("ligada", estado("sala", { amuleto: "uva" }), { passo: "cor", editando: false })).toBe("cor");
  expect(telaAtual("ligada", estado("hub", {}), { passo: "amuleto", editando: false })).toBe("amuleto");
});
test("pronta na sala", () => expect(telaAtual("ligada", prontaNaSala, L)).toBe("sala"));
test("pronta na sala e editando: volta ao passo local", () =>
  expect(telaAtual("ligada", prontaNaSala, { passo: "cor", editando: true })).toBe("cor"));
test("pronta com hub aberto", () => expect(telaAtual("ligada", prontaNoHub, L)).toBe("hub"));
test("pronta com hub aberto vai para o hub mesmo se estava editando", () =>
  expect(telaAtual("ligada", prontaNoHub, { passo: "cor", editando: true })).toBe("hub"));
test("reconectando mantém a tela em que estava", () =>
  expect(telaAtual("reconectando", prontaNaSala, L)).toBe("sala"));

test("ao abrir o app, quem já tinha amuleto e não confirmou volta direto para a cor", () =>
  expect(localInicial(estado("sala", { amuleto: "uva" }))).toEqual({ passo: "cor", editando: false }));
test("ao abrir o app sem amuleto, sem lugar ou já pronta, o passo começa no amuleto", () => {
  for (const e of [estado("sala", {}), estado("sala", null), prontaNaSala, prontaNoHub]) {
    expect(localInicial(e)).toEqual({ passo: "amuleto", editando: false });
  }
});

const partida = { etapa: "pergunta" } as EstadoPublico["quiz"];
test("com uma partida do quiz aberta, quem está pronta vai para o quiz", () =>
  expect(telaAtual("ligada", { ...prontaNoHub, quiz: partida }, L)).toBe("quiz"));
test("quem ainda escolhe o avatar termina a escolha antes de entrar no quiz", () =>
  expect(telaAtual("ligada", { ...estado("hub", {}), quiz: partida }, L)).toBe("amuleto"));

test("com a brincadeira das resoluções aberta, todos vão para a tela dela", () => {
  const jogo = {
    etapa: "escrever" as const,
    escreveram: [],
    minhas: null,
    jogadores: [],
    naMesa: null,
    placar: [],
    vencedores: null,
  };
  expect(telaAtual("ligada", { ...prontaNoHub, resolucoes: jogo }, L)).toBe("resolucoes");
  expect(telaAtual("ligada", { ...estado("hub", null), resolucoes: jogo }, L)).toBe("quem");
});

test("com o leilão aberto, todos vão para a tela dele", () => {
  const leilao = { etapa: "lance" } as EstadoPublico["leilao"];
  expect(telaAtual("ligada", { ...prontaNoHub, leilao }, L)).toBe("leilao");
  expect(telaAtual("ligada", { ...estado("hub", null), leilao }, L)).toBe("quem");
});

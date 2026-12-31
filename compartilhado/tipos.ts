import type { AmuletoId, CorId } from "./catalogo";
import type { QuizPublico } from "./quiz";
import type { LeilaoPublico } from "./leilao";
import type { ResolucoesPublico } from "./resolucoes";

export type { AmuletoId, CorId };

/** Uma das sete pessoas da festa. A lista mora só no servidor. */
/** O artigo que acompanha o nome na tela: "Sou a Denise!", "Sou o Lucas!". Quem informa é quem organiza. */
export type Artigo = "a" | "o";

export interface Participante {
  id: string;
  nome: string;
  artigo: Artigo;
  foto: string | null;
  conduz: boolean;
}

export type Fase = "sala" | "hub";

/** As brincadeiras que têm resultado guardado. */
export type Brincadeira = "retrospectiva" | "resolucoes" | "leilao";
export const BRINCADEIRAS: readonly Brincadeira[] = ["retrospectiva", "resolucoes", "leilao"];

/** Quem ganhou cada brincadeira já jogada até o resultado (ids). Lista vazia: terminou sem vencedor. */
export type Campeoes = Partial<Record<Brincadeira, string[]>>;

/** Quem já leu as regras de cada brincadeira e tocou em "Ok, entendi" (ids). Começar a brincadeira zera a lista dela. */
export type Entenderam = Partial<Record<Brincadeira, string[]>>;

export type Acao =
  /** Só entra em lugar livre: para mudar de aparelho, a pessoa sai do primeiro ("desfazer"). */
  | { tipo: "entrar"; pessoa: string }
  | { tipo: "escolherAmuleto"; amuleto: AmuletoId }
  | { tipo: "escolherCor"; cor: CorId }
  | { tipo: "confirmar" }
  | { tipo: "desfazer" }
  | { tipo: "abrirHub" }
  | { tipo: "fecharHub" }
  | { tipo: "recomecar" }
  /** Quem conduz tira uma pessoa do aparelho em que ela entrou (celular perdido ou sem bateria). */
  | { tipo: "liberarLugar"; pessoa: string }
  /** Quem joga leu as regras da brincadeira e espera quem conduz começar. */
  | { tipo: "entendi"; brincadeira: Brincadeira }
  /**
   * O quiz (Retrospectiva 2026). Começar, exibir a resposta (só com todos tendo respondido), avançar
   * e encerrar são de quem conduz.
   */
  | { tipo: "quizComecar" }
  | { tipo: "quizResponder"; resposta: string }
  | { tipo: "quizRevelar" }
  | { tipo: "quizAvancar" }
  | { tipo: "quizEncerrar" }
  /** Quem conduz conta como certa (ou volta atrás) uma resposta digitada que o app recusou. */
  | { tipo: "quizValidar"; pessoa: string; vale: boolean }
  /** "De quem é a resolução?". Começar, liberar a votação, avançar e encerrar são de quem conduz. */
  | { tipo: "resolucoesComecar" }
  | { tipo: "resolucoesEscrever"; resolucoes: string[]; desejos: string[]; palavra: string }
  | { tipo: "resolucoesLiberar" }
  /** O voto na carta da mesa: quem a pessoa acha que escreveu (id). */
  | { tipo: "resolucoesVotar"; em: string }
  | { tipo: "resolucoesAvancar" }
  | { tipo: "resolucoesEncerrar" }
  /**
   * O "Leilão da Sorte". Começar, revelar os lances (só com todos tendo dado lance), avançar e
   * encerrar são de quem conduz.
   */
  | { tipo: "leilaoComecar" }
  /** O lance secreto na carta da mesa, em reais inteiros. */
  | { tipo: "leilaoLance"; valor: number }
  | { tipo: "leilaoRevelar" }
  | { tipo: "leilaoAvancar" }
  | { tipo: "leilaoEncerrar" };

export type Motivo =
  | "acao-invalida"
  | "pessoa-desconhecida"
  | "ocupado"
  | "sem-lugar"
  | "amuleto-ocupado"
  | "avatar-incompleto"
  | "hub-aberto"
  | "so-quem-conduz"
  /** O arquivo de perguntas está vazio, ausente ou sem nenhuma pergunta válida. */
  | "sem-perguntas"
  /** Não há partida, ou ela não está na etapa que a ação pede. */
  | "quiz-fechado"
  /** Ainda falta alguém responder: a resposta só é exibida antes do tempo com todos tendo respondido. */
  | "faltam-respostas"
  /** A brincadeira das resoluções não está aberta, ou não está na etapa que a ação pede. */
  | "resolucoes-fechadas"
  /** Menos de duas pessoas escreveram: não há em quem votar. */
  | "faltam-autores"
  /** O leilão não está aberto, ou não está na etapa que a ação pede. */
  | "leilao-fechado"
  /** Menos de duas pessoas prontas: não há leilão. */
  | "faltam-jogadores"
  /** Ainda falta alguém dar lance: os lances só são revelados antes do tempo com todos tendo dado. */
  | "faltam-lances"
  /** Ainda falta alguém pronto tocar em "Ok, entendi" nas regras: a brincadeira não começa. */
  | "faltam-entender"
  /** Só o celular produz este: a ação nem chegou ao servidor. */
  | "sem-conexao";

export type Resposta = { ok: true } | { ok: false; motivo: Motivo };

export interface PessoaPublica {
  id: string;
  nome: string;
  artigo: Artigo;
  foto: string | null;
  conduz: boolean;
  entrou: boolean;
  amuleto: AmuletoId | null;
  cor: CorId | null;
  pronta: boolean;
  ausente: boolean;
}

/** O que cada celular recebe: o estado da festa visto por aquele aparelho. */
export interface EstadoPublico {
  fase: Fase;
  pessoas: PessoaPublica[];
  voce: string | null;
  /** A partida do quiz em andamento, ou null. */
  quiz: QuizPublico | null;
  /** "De quem é a resolução?" em andamento, ou null. */
  resolucoes: ResolucoesPublico | null;
  /** O "Leilão da Sorte" em andamento, ou null. */
  leilao: LeilaoPublico | null;
  /** Quem ganhou cada brincadeira já terminada, para o painel de brincadeiras. */
  campeoes: Campeoes;
  /** Quem já tocou em "Ok, entendi" nas regras de cada brincadeira. */
  entenderam: Entenderam;
}

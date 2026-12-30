/* Os números da Retrospectiva 2026 (o quiz). As regras na tela e o jogo no servidor leem daqui. */

/** Quantas perguntas tem uma partida sem empate. */
export const PERGUNTAS_DO_QUIZ = 10;

/** Com empate em primeiro lugar, as perguntas continuam até esta, no máximo. */
export const LIMITE_COM_EMPATE = 15;

/** Quanto tempo cada pergunta fica aberta. Quem não responde a tempo fica com a resposta em branco. */
export const TEMPO_POR_PERGUNTA_MS = 30_000;

/** Quantas opções aparecem nas perguntas de completar a frase. */
export const OPCOES_POR_LACUNA = 3;

/** Os três jeitos de responder: escolher o mês, digitar, ou escolher uma das opções. */
export type TipoDePergunta = "mes" | "texto" | "opcoes";

export const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

/** O tamanho máximo de uma resposta digitada. */
export const TAMANHO_DA_RESPOSTA = 80;

/** A pergunta como o celular a recebe: sem a resposta. */
export interface PerguntaPublica {
  tipo: TipoDePergunta;
  texto: string;
  /** Endereço da imagem (da pasta do projeto ou da internet), ou null. */
  imagem: string | null;
  opcoes: string[] | null;
}

export type EtapaDoQuiz = "pergunta" | "resposta" | "fim";

export interface LinhaDoPlacar {
  pessoa: string;
  pontos: number;
}

/** O que uma pessoa escreveu numa pergunta de digitar, como aparece depois de revelada a resposta. */
export interface RespostaEscrita {
  pessoa: string;
  resposta: string;
  /** Vale ponto: o app aceitou, ou quem conduz contou como certa. */
  certa: boolean;
  /** Foi quem conduz que contou como certa (o app tinha recusado). */
  validada: boolean;
}

/** A partida vista por um celular. A resposta certa só aparece depois de revelada. */
export interface QuizPublico {
  etapa: EtapaDoQuiz;
  /** A rodada atual, a partir de 1. */
  rodada: number;
  /** Quantas perguntas a partida tem até aqui (10, ou a rodada atual no desempate). */
  previstas: number;
  desempate: boolean;
  pergunta: PerguntaPublica;
  /**
   * Com a pergunta aberta: quantos milissegundos faltam, contados pelo servidor na hora do envio
   * (cada celular conta a partir de quando recebeu, sem depender do próprio relógio). Senão, null.
   */
  restaMs: number | null;
  /** Quem já respondeu esta rodada (ids). */
  responderam: string[];
  /** A resposta deste celular nesta rodada, como foi enviada (o mês vai como "1" a "12"). */
  minhaResposta: string | null;
  /** Só com a resposta revelada: a resposta certa, pronta para mostrar. */
  gabarito: string | null;
  /** Só com a resposta revelada: quem acertou esta rodada (ids). */
  acertaram: string[] | null;
  /** Só com a resposta revelada, nas perguntas de digitar: o que cada um escreveu, na ordem em que respondeu. */
  escritas: RespostaEscrita[] | null;
  /** Pontos das rodadas já reveladas, do maior para o menor. */
  placar: LinhaDoPlacar[];
  /** Com a resposta revelada: esta foi a última pergunta. */
  ultima: boolean;
  /** No fim: quem ficou em primeiro lugar (mais de um = empate, dividem os pontos). */
  vencedores: string[] | null;
}

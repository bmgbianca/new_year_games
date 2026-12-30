/* Os números e os tipos de "De quem é a resolução?". As regras na tela e o jogo no servidor leem daqui. */
import type { LinhaDoPlacar } from "./quiz";

/** Quantas resoluções cada pessoa escreve. */
export const RESOLUCOES_POR_PESSOA = 3;

/** Quantos desejos cada pessoa escreve. */
export const DESEJOS_POR_PESSOA = 3;

/** O tamanho máximo de uma resolução ou de um desejo. */
export const TAMANHO_DA_RESOLUCAO = 120;

/** O tamanho máximo da palavra regente (uma palavra só, sem espaços). */
export const TAMANHO_DA_PALAVRA = 30;

/** Com menos gente escrevendo do que isto não há em quem votar. */
export const MINIMO_DE_AUTORES = 2;

/** Quanto tempo cada votação fica aberta. Quem não vota a tempo fica sem voto nessa carta. */
export const TEMPO_POR_VOTACAO_MS = 15_000;

/** As três perguntas, na ordem em que as respostas aparecem na votação. */
export type TipoDeCarta = "resolucao" | "desejo" | "palavra";

/** Escrever → votar em quem escreveu a carta da mesa → ver quem escreveu → (próxima carta) → resultado. */
export type EtapaDasResolucoes = "escrever" | "votar" | "revelar" | "fim";

/** O que uma pessoa escreve. */
export interface Escritas {
  resolucoes: string[];
  desejos: string[];
  palavra: string;
}

/** O voto de uma pessoa numa carta já revelada. */
export interface VotoRevelado {
  pessoa: string;
  /** Em quem ela votou (id). */
  em: string;
}

/** A carta que está na tela de todos. */
export interface CartaNaMesa {
  /** A partir de 1. */
  numero: number;
  total: number;
  tipo: TipoDeCarta;
  texto: string;
  /** Foi este celular que escreveu (não vota, e disfarça enquanto ninguém sabe). */
  minha: boolean;
  /**
   * Com a votação aberta: quantos milissegundos faltam, contados pelo servidor na hora do envio
   * (cada celular conta a partir de quando recebeu). Senão, null.
   */
  restaMs: number | null;
  /** Quem já votou nesta carta (ids). */
  votaram: string[];
  /** Em quem este celular votou (id), ou null. */
  meuVoto: string | null;
  /** Só revelada: quem escreveu (ids; mais de um quando escreveram a mesma coisa). */
  autores: string[] | null;
  /** Só revelada: quem acertou (ids). */
  acertaram: string[] | null;
  /** Só revelada: o voto de cada um. */
  votos: VotoRevelado[] | null;
}

/** A brincadeira vista por um celular. De quem é cada carta só aparece quando a votação dela fecha. */
export interface ResolucoesPublico {
  etapa: EtapaDasResolucoes;
  /** Quem já entregou o que escreveu (ids). */
  escreveram: string[];
  /** O que este celular escreveu, ou null se ainda não entregou. */
  minhas: Escritas | null;
  /** Depois de liberada a votação: quem está jogando (ids). Antes, vazio. */
  jogadores: string[];
  /** Na votação e na revelação: a carta que está na mesa. */
  naMesa: CartaNaMesa | null;
  /** Um ponto por voto certo, contando só as cartas já reveladas. Do maior para o menor. */
  placar: LinhaDoPlacar[];
  /** No fim: quem ficou em primeiro lugar (mais de um = empate). */
  vencedores: string[] | null;
}

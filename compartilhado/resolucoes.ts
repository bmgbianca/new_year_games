/* Os números e os tipos de "De quem é a resolução?". As regras na tela e o jogo no servidor leem daqui. */
import type { LinhaDoPlacar } from "./quiz";

/** Quantas resoluções cada pessoa escreve (e quantas recebe para adivinhar). */
export const RESOLUCOES_POR_PESSOA = 3;

/** O tamanho máximo de uma resolução. */
export const TAMANHO_DA_RESOLUCAO = 120;

/** Com menos gente escrevendo do que isto não há como distribuir. */
export const MINIMO_DE_AUTORES = 2;

/** Escrever → adivinhar de quem é cada uma → revelar uma a uma → resultado. */
export type EtapaDasResolucoes = "escrever" | "adivinhar" | "revelar" | "fim";

/** Uma resolução que este celular recebeu para adivinhar. Não diz de quem é. */
export interface ResolucaoRecebida {
  id: number;
  texto: string;
  /** Em quem esta pessoa apostou (id), ou null se ainda não apostou. */
  palpite: string | null;
}

/** A resolução que está na tela de todos durante a revelação. */
export interface ResolucaoNaMesa {
  /** A partir de 1. */
  numero: number;
  total: number;
  texto: string;
  /** Quem recebeu esta resolução (id). */
  para: string;
  /** Em quem essa pessoa apostou (id), ou null se não apostou. */
  palpite: string | null;
  /** Já se mostrou quem escreveu? */
  aberta: boolean;
  /** Só com ela aberta: quem escreveu (id). */
  autor: string | null;
  /** Só com ela aberta: o palpite estava certo? */
  acertou: boolean | null;
  /** Foi este celular que escreveu (para a pessoa disfarçar enquanto ninguém sabe). */
  minha: boolean;
}

/** A brincadeira vista por um celular. De quem é cada resolução só aparece na revelação. */
export interface ResolucoesPublico {
  etapa: EtapaDasResolucoes;
  /** Quem já entregou as suas resoluções (ids). */
  escreveram: string[];
  /** O que este celular escreveu, ou null se ainda não entregou. */
  minhas: string[] | null;
  /** Depois da distribuição: quem está jogando (ids). Antes, vazio. */
  jogadores: string[];
  /** As resoluções que este celular recebeu (vazio antes da distribuição, e para quem não escreveu). */
  recebidas: ResolucaoRecebida[];
  /** Quem já entregou os palpites (ids). */
  palpitaram: string[];
  /** Na revelação: a resolução que está na mesa. */
  naMesa: ResolucaoNaMesa | null;
  /** Um ponto por palpite certo, contando só o que já foi revelado. Do maior para o menor. */
  placar: LinhaDoPlacar[];
  /** No fim: quem ficou em primeiro lugar (mais de um = empate). */
  vencedores: string[] | null;
}

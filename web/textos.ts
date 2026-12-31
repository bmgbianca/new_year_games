import type { Artigo } from "../compartilhado/tipos";

/* Frases que levam o nome de alguém, com o artigo que quem organiza informou para cada pessoa. */

type Nomeada = { nome: string; artigo: Artigo };

/** "a Denise", "o Lucas". */
export const comArtigo = (p: Nomeada): string => `${p.artigo} ${p.nome}`;

/** O botão que confirma a foto escolhida: "Sou a Denise!". */
export const souFulano = (p: Nomeada): string => `Sou ${comArtigo(p)}!`;

/** "da Denise", "do Lucas". */
export const deFulano = (p: Nomeada): string => `d${comArtigo(p)}`;

/** "na Denise", "no Lucas". */
export const emFulano = (p: Nomeada): string => `n${comArtigo(p)}`;

/** "A Denise", "O Lucas": para começar uma frase. */
export const comArtigoNoInicio = (p: Nomeada): string => `${p.artigo.toUpperCase()} ${p.nome}`;

/** "a Bianca", "a Bianca e o Lucas", "a Bianca, o Lucas e a Talita". */
export function juntar(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** A linha do painel de brincadeiras para uma brincadeira já terminada. */
export function quemGanhou(vencedores: Nomeada[]): string {
  const primeiro = vencedores[0];
  if (primeiro === undefined) return "Terminou sem vencedor";
  if (vencedores.length === 1) return `${comArtigoNoInicio(primeiro)} ganhou!`;
  return `Empate: ${juntar(vencedores.map(comArtigo))}`;
}

/** O dinheiro do leilão: "R$ 1.000". */
export const reais = (valor: number): string => `R$ ${String(valor).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

/** Um total de pontos: "175 pontos", "1 ponto", "−50 pontos". */
export function emPontos(pontos: number): string {
  const modulo = Math.abs(pontos);
  return `${pontos < 0 ? "−" : ""}${modulo} ${modulo === 1 ? "ponto" : "pontos"}`;
}

/** Os pontos impressos numa carta, sempre com sinal: "+50 pontos", "−25 pontos". */
export const pontosDaCarta = (pontos: number): string => (pontos < 0 ? emPontos(pontos) : `+${emPontos(pontos)}`);

/** Quantas cartas alguém tem: "1 carta", "4 cartas". */
export const emCartas = (quantas: number): string => `${quantas} ${quantas === 1 ? "carta" : "cartas"}`;

/** Quantas cartas ainda vão sair depois da que está na mesa: "faltam 9", "falta 1", "é a última". */
export function faltamCartas(rodada: number, total: number): string {
  const faltam = total - rodada;
  if (faltam <= 0) return "é a última";
  return faltam === 1 ? "falta 1" : `faltam ${faltam}`;
}

/* Os números, as cartas e os tipos do "Leilão da Sorte". As regras na tela e o jogo no servidor leem daqui. */

/** O dinheiro com que cada jogador começa. */
export const SALDO_INICIAL = 1000;

/** Quanto tempo cada carta fica aberta para lances. Quem não dá lance a tempo fica com lance zero. */
export const TEMPO_POR_LANCE_MS = 30_000;

/** Com menos gente do que isto não há leilão. */
export const MINIMO_DE_JOGADORES = 2;
/** Os lances vão de 5 em 5 reais. */
export const PASSO_DO_LANCE = 5;

export type CartaId =
  | "lentilhas"
  | "louro"
  | "roma"
  | "uvas"
  | "ondas"
  | "ervas"
  | "espumante"
  | "branco"
  | "sapato"
  | "vassoura"
  | "onda-cortada"
  | "nota-falsa";

export interface CartaDoLeilao {
  id: CartaId;
  nome: string;
  /** Negativo nas cartas de azar: nelas, o MENOR lance fica com a carta. */
  pontos: number;
}

export const CARTAS: readonly CartaDoLeilao[] = [
  { id: "lentilhas", nome: "Pratão de lentilhas", pontos: 10 },
  { id: "louro", nome: "Carteira com folha de louro", pontos: 50 },
  { id: "roma", nome: "9 sementes de romã", pontos: 75 },
  { id: "uvas", nome: "Cacho com 12 uvas verdes", pontos: 25 },
  { id: "ondas", nome: "7 ondas perfeitas", pontos: 100 },
  { id: "ervas", nome: "Banho de ervas", pontos: 50 },
  { id: "espumante", nome: "Taça de espumante com anel de ouro", pontos: 100 },
  { id: "branco", nome: "Look branco completinho", pontos: 25 },
  { id: "sapato", nome: "Sapato com nota de dinheiro", pontos: 75 },
  { id: "vassoura", nome: "Casa impecável varrida com vassoura novinha", pontos: 10 },
  { id: "onda-cortada", nome: "Ops, alguém cortou sua onda", pontos: -50 },
  { id: "nota-falsa", nome: "Ops, a nota de dinheiro no seu sapato era falsa", pontos: -25 },
];

export const cartaDoLeilao = (id: CartaId): CartaDoLeilao => CARTAS.find((c) => c.id === id) as CartaDoLeilao;

/** A ordem das regras: da que vale menos para a que vale mais, com as duas de azar no fim. */
export function cartasParaApresentar(): CartaDoLeilao[] {
  const boas = CARTAS.filter((c) => c.pontos >= 0).sort((a, b) => a.pontos - b.pontos);
  const azar = CARTAS.filter((c) => c.pontos < 0).sort((a, b) => b.pontos - a.pontos);
  return [...boas, ...azar];
}

/** Dar o lance secreto → ver os lances e quem levou → (próxima carta) → resultado. */
export type EtapaDoLeilao = "lance" | "revelar" | "fim";

/** Uma rodada de desempate: só quem empatou volta a dar lance, a partir do valor em que empatou. */
export interface DesempatePublico {
  /** Quem empatou (ids), na ordem dos jogadores. */
  entre: string[];
  /** O lance em que empataram: ninguém pode oferecer menos do que isto agora. */
  valor: number;
  /** A partir de 1: a primeira rodada de desempate desta carta, a segunda… */
  numero: number;
}

/** O lance de um jogador, já revelado. */
export interface LanceRevelado {
  pessoa: string;
  valor: number;
  /** Não deu lance a tempo (vale como zero). */
  emBranco: boolean;
  /** Quanto saiu do saldo dela por causa desta carta. */
  pagou: number;
}

/** O desfecho de uma carta. */
export interface Arremate {
  /** Do maior lance para o menor. */
  lances: LanceRevelado[];
  /** Quem ficou com a carta (id), ou null se ninguém ofereceu nada por ela. */
  dono: string | null;
  /** Ninguém aumentou o lance no desempate, e o sorteio decidiu quem ficou com a carta. */
  sorteio: boolean;
  /** Quantas rodadas de desempate esta carta teve. */
  desempates: number;
}

/** A linha de um jogador no resultado. */
export interface LinhaFinal {
  pessoa: string;
  saldo: number;
  pontos: number;
  cartas: CartaId[];
  /** Terminou com menos dinheiro que todos: está fora, tenha os pontos que tiver. */
  eliminada: boolean;
}

/** O leilão visto por um celular. Saldo, cartas e lances dos outros ficam em segredo até a hora certa. */
export interface LeilaoPublico {
  etapa: EtapaDoLeilao;
  /** A partir de 1. */
  rodada: number;
  total: number;
  /** Quem está jogando (ids). Quem chegou depois só assiste. */
  jogadores: string[];
  /** A carta que está em leilão (ou acabou de ser arrematada). No resultado, null. */
  carta: CartaId | null;
  /**
   * Com os lances abertos: quantos milissegundos faltam, contados pelo servidor na hora do envio
   * (cada celular conta a partir de quando recebeu). Senão, null.
   */
  restaMs: number | null;
  /** Com os lances abertos por causa de um empate: quem empatou e em quanto. Senão, null. */
  desempate: DesempatePublico | null;
  /** Quem já deu lance nesta rodada de lances (ids), sem o valor. */
  deramLance: string[];
  /** O último lance deste celular nesta carta, ou null. No desempate, quem ainda não deu o novo lance vê o anterior. */
  meuLance: number | null;
  /** O dinheiro deste celular (só ele vê), ou null para quem só assiste. */
  meuSaldo: number | null;
  /** As cartas que este celular já arrematou (só ele vê). */
  minhasCartas: CartaId[];
  /** Quantas cartas cada jogador tem (todos veem a quantidade, nunca quais são). */
  quantasCartas: Record<string, number>;
  /** Só com os lances revelados. */
  arremate: Arremate | null;
  /** Só no resultado: todo mundo, com quem está na disputa primeiro (mais pontos em cima). */
  final: LinhaFinal[] | null;
  /** Só no resultado: quem ganhou (mais de um = empate). */
  vencedores: string[] | null;
}

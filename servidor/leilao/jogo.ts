import {
  CARTAS,
  MINIMO_DE_JOGADORES,
  PASSO_DO_LANCE,
  SALDO_INICIAL,
  cartaDoLeilao,
  type Arremate,
  type CartaId,
  type EtapaDoLeilao,
  type LeilaoPublico,
  type LinhaFinal,
} from "../../compartilhado/leilao";
import { sortear } from "../quiz/partida";

/* O "Leilão da Sorte", sem rede e sem disco: entra um estado, sai o novo estado (ou null se não pode). */

/** O que aconteceu com uma carta. Enquanto ela está aberta, só os lances estão preenchidos. */
export interface Rodada {
  /** Quem deu lance (id) → quanto ofereceu. Quem não está aqui não deu lance (vale zero). */
  lances: Record<string, number>;
  /** Quem ficou com a carta, ou null (carta ainda aberta, ou ninguém ofereceu nada). */
  dono: string | null;
  /** Ninguém aumentou o lance no desempate, e o sorteio decidiu. */
  sorteio: boolean;
  /** Quem pagou (id) → quanto saiu do saldo. */
  pagos: Record<string, number>;
  /** A última rodada de desempate desta carta (aberta, ou a que a decidiu); sem empate, null. */
  desempate: Desempate | null;
}

/** Uma rodada de desempate: só quem empatou dá lance de novo, nunca abaixo do valor do empate. */
export interface Desempate {
  entre: string[];
  valor: number;
  /** A partir de 1. */
  numero: number;
  /** Quem já deu o novo lance nesta rodada de desempate. */
  deram: string[];
}

export interface EstadoLeilao {
  etapa: EtapaDoLeilao;
  /** Quem joga (ids), na ordem em que entrou no leilão. */
  jogadores: string[];
  /** O dinheiro de cada jogador. */
  saldos: Record<string, number>;
  /** As doze cartas na ordem em que vão a leilão. Ninguém fora do servidor vê as que ainda não saíram. */
  ordem: CartaId[];
  /** A posição, em `ordem`, da carta que está em leilão. */
  vez: number;
  /** Uma entrada por carta já aberta; a última é a que está em leilão. */
  rodadas: Rodada[];
  /** Com os lances abertos: o instante (ms) em que fecham sozinhos. Sem prazo marcado, null. */
  prazo: number | null;
}

const rodadaVazia = (): Rodada => ({ lances: {}, dono: null, sorteio: false, pagos: {}, desempate: null });

/** Começa o leilão com quem está jogando: todos com o mesmo dinheiro e as cartas embaralhadas. */
export function novoLeilao(jogadores: string[], aleatorio: () => number): EstadoLeilao | null {
  if (jogadores.length < MINIMO_DE_JOGADORES) return null;
  return {
    etapa: "lance",
    jogadores: [...jogadores],
    saldos: Object.fromEntries(jogadores.map((p) => [p, SALDO_INICIAL])),
    ordem: sortear(
      CARTAS.map((c) => c.id),
      aleatorio,
    ),
    vez: 0,
    rodadas: [rodadaVazia()],
    prazo: null,
  };
}

/** Dá à carta aberta o tempo para os lances, contado a partir de agora. */
export function comPrazo(j: EstadoLeilao, agora: number, tempoMs: number): EstadoLeilao {
  return j.etapa === "lance" ? { ...j, prazo: agora + tempoMs } : j;
}

/** O tempo da carta aberta acabou? */
export function tempoEsgotado(j: EstadoLeilao, agora: number): boolean {
  return j.etapa === "lance" && j.prazo !== null && agora >= j.prazo;
}

const naMesa = (j: EstadoLeilao): Rodada => j.rodadas[j.vez] ?? rodadaVazia();

/**
 * Guarda (ou troca) o lance secreto de um jogador: de 5 em 5 reais, de zero até o saldo dele.
 * No desempate só dá lance quem empatou, e nunca abaixo do valor do empate.
 */
export function darLance(j: EstadoLeilao, pessoa: string, valor: number): EstadoLeilao | null {
  if (j.etapa !== "lance") return null;
  const saldo = j.saldos[pessoa];
  if (saldo === undefined || !j.jogadores.includes(pessoa)) return null;
  if (!Number.isInteger(valor) || valor < 0 || valor > saldo || valor % PASSO_DO_LANCE !== 0) return null;
  const rodada = naMesa(j);
  let desempate = rodada.desempate;
  if (desempate !== null) {
    if (!desempate.entre.includes(pessoa) || valor < desempate.valor) return null;
    desempate = { ...desempate, deram: [...desempate.deram.filter((p) => p !== pessoa), pessoa] };
  }
  const rodadas = [...j.rodadas];
  rodadas[j.vez] = { ...rodada, lances: { ...rodada.lances, [pessoa]: valor }, desempate };
  return { ...j, rodadas };
}

/** Quem já deu lance nesta rodada de lances (no desempate, só os novos lances contam). */
function deramLance(j: EstadoLeilao): string[] {
  const rodada = naMesa(j);
  const deram = rodada.desempate?.deram;
  return j.jogadores.filter((p) => (deram === undefined ? p in rodada.lances : deram.includes(p)));
}

/** Todos os jogadores presentes de quem se espera um lance (no desempate, só os empatados) já deram? */
export function todosDeramLance(j: EstadoLeilao, presentes: string[]): boolean {
  const esperados = (naMesa(j).desempate?.entre ?? j.jogadores).filter((p) => presentes.includes(p));
  const deram = deramLance(j);
  return esperados.length > 0 && esperados.every((p) => deram.includes(p));
}

/**
 * Fecha os lances. Carta de sorte: o maior lance leva e paga (se ninguém ofereceu nada, fica sem dono).
 * Carta de azar: o menor lance fica com ela sem pagar, e todos os outros pagam o que ofereceram.
 *
 * Empate: a carta continua aberta (etapa "lance", sem prazo marcado) numa rodada de desempate só
 * para quem empatou, quantas vezes for preciso. Só quando uma rodada de desempate termina igual
 * começou (os mesmos empatados, no mesmo valor: ninguém aumentou) é que o sorteio decide.
 */
export function revelar(j: EstadoLeilao, aleatorio: () => number): EstadoLeilao | null {
  if (j.etapa !== "lance") return null;
  const rodada = naMesa(j);
  const carta = cartaDoLeilao(j.ordem[j.vez] as CartaId);
  const lance = (p: string): number => rodada.lances[p] ?? 0;
  const antes = rodada.desempate;
  /** Quem ainda disputa: todos, ou só os que empataram na rodada anterior. */
  const naDisputa = antes?.entre ?? j.jogadores;
  const valores = naDisputa.map(lance);
  const deSorte = carta.pontos >= 0;
  const decisivo = deSorte ? Math.max(...valores) : Math.min(...valores);
  const rodadas = [...j.rodadas];
  let desfecho: Pick<Rodada, "dono" | "sorteio" | "pagos">;
  if (deSorte && decisivo === 0) {
    desfecho = { dono: null, sorteio: false, pagos: {} };
  } else {
    const empatados = naDisputa.filter((p) => lance(p) === decisivo);
    const ninguemAumentou = antes !== null && empatados.length === antes.entre.length && decisivo === antes.valor;
    if (empatados.length > 1 && !ninguemAumentou) {
      const desempate: Desempate = { entre: empatados, valor: decisivo, numero: (antes?.numero ?? 0) + 1, deram: [] };
      rodadas[j.vez] = { ...rodada, desempate };
      return { ...j, rodadas, prazo: null };
    }
    const dono = empatados[Math.min(empatados.length - 1, Math.floor(aleatorio() * empatados.length))] as string;
    const pagam = deSorte ? [dono] : j.jogadores.filter((p) => p !== dono && lance(p) > 0);
    desfecho = { dono, sorteio: empatados.length > 1, pagos: Object.fromEntries(pagam.map((p) => [p, lance(p)])) };
  }
  const saldos = { ...j.saldos };
  for (const [pessoa, valor] of Object.entries(desfecho.pagos)) saldos[pessoa] = (saldos[pessoa] ?? 0) - valor;
  rodadas[j.vez] = { ...rodada, ...desfecho };
  return { ...j, etapa: "revelar", saldos, rodadas, prazo: null };
}

/** Com os lances revelados: abre a próxima carta; depois da última, vai para o resultado. */
export function avancar(j: EstadoLeilao): EstadoLeilao | null {
  if (j.etapa !== "revelar") return null;
  if (j.vez + 1 >= j.ordem.length) return { ...j, etapa: "fim", prazo: null };
  return { ...j, etapa: "lance", vez: j.vez + 1, rodadas: [...j.rodadas, rodadaVazia()], prazo: null };
}

/** As cartas que a pessoa arrematou, na ordem em que saíram. */
function cartasDe(j: EstadoLeilao, pessoa: string): CartaId[] {
  return j.rodadas.flatMap((r, i) => (r.dono === pessoa ? [j.ordem[i] as CartaId] : []));
}

/**
 * O resultado: quem tem menos dinheiro está fora (todos os empatados no menor saldo; se todo mundo
 * tem o mesmo, ninguém sai). Entre os outros ganha quem tem mais pontos; no empate, quem tem mais
 * dinheiro; empatando nos dois, dividem a vitória.
 */
export function resultado(j: EstadoLeilao): { linhas: LinhaFinal[]; vencedores: string[] } {
  const saldo = (p: string): number => j.saldos[p] ?? 0;
  const menor = Math.min(...j.jogadores.map(saldo));
  const todosIguais = j.jogadores.every((p) => saldo(p) === menor);
  const linhas: LinhaFinal[] = j.jogadores.map((pessoa) => {
    const cartas = cartasDe(j, pessoa);
    return {
      pessoa,
      saldo: saldo(pessoa),
      pontos: cartas.reduce((soma, id) => soma + cartaDoLeilao(id).pontos, 0),
      cartas,
      eliminada: !todosIguais && saldo(pessoa) === menor,
    };
  });
  linhas.sort((a, b) => Number(a.eliminada) - Number(b.eliminada) || b.pontos - a.pontos || b.saldo - a.saldo);
  const naDisputa = linhas.filter((l) => !l.eliminada);
  const lider = naDisputa[0];
  const vencedores =
    lider === undefined
      ? []
      : naDisputa.filter((l) => l.pontos === lider.pontos && l.saldo === lider.saldo).map((l) => l.pessoa);
  return { linhas, vencedores: j.jogadores.filter((p) => vencedores.includes(p)) };
}

export const vencedores = (j: EstadoLeilao): string[] => resultado(j).vencedores;

/** O desfecho da carta da mesa, para mostrar a todos. */
function arremate(j: EstadoLeilao): Arremate {
  const rodada = naMesa(j);
  const lances = j.jogadores.map((pessoa) => ({
    pessoa,
    valor: rodada.lances[pessoa] ?? 0,
    emBranco: !(pessoa in rodada.lances),
    pagou: rodada.pagos[pessoa] ?? 0,
  }));
  lances.sort((a, b) => b.valor - a.valor);
  return { lances, dono: rodada.dono, sorteio: rodada.sorteio, desempates: rodada.desempate?.numero ?? 0 };
}

/** O leilão visto por uma pessoa. Saldo e cartas são só os dela; os lances dos outros só saem revelados. */
export function visaoDoLeilao(j: EstadoLeilao, pessoa: string | null, agora: number): LeilaoPublico {
  const joga = pessoa !== null && j.jogadores.includes(pessoa);
  const fim = j.etapa === "fim";
  const aberto = j.etapa === "lance";
  const desempate = naMesa(j).desempate;
  const final = fim ? resultado(j) : null;
  return {
    etapa: j.etapa,
    rodada: j.vez + 1,
    total: j.ordem.length,
    jogadores: j.jogadores,
    carta: fim ? null : (j.ordem[j.vez] ?? null),
    restaMs: j.etapa !== "lance" || j.prazo === null ? null : Math.max(0, j.prazo - agora),
    desempate: aberto && desempate !== null ? { entre: desempate.entre, valor: desempate.valor, numero: desempate.numero } : null,
    deramLance: aberto ? deramLance(j) : [],
    meuLance: joga && aberto ? (naMesa(j).lances[pessoa] ?? null) : null,
    meuSaldo: joga ? (j.saldos[pessoa] ?? 0) : null,
    minhasCartas: joga ? cartasDe(j, pessoa) : [],
    quantasCartas: Object.fromEntries(j.jogadores.map((p) => [p, cartasDe(j, p).length])),
    arremate: j.etapa === "revelar" ? arremate(j) : null,
    final: final?.linhas ?? null,
    vencedores: final?.vencedores ?? null,
  };
}

const ehInteiro = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Um registro pessoa → reais, só com jogadores do leilão. */
function lerValores(bruto: unknown, jogadores: string[]): Record<string, number> | null {
  if (!ehObjeto(bruto)) return null;
  const lidos: Record<string, number> = {};
  for (const [pessoa, valor] of Object.entries(bruto)) {
    if (!jogadores.includes(pessoa) || !ehInteiro(valor)) return null;
    lidos[pessoa] = valor;
  }
  return lidos;
}

/** Um desempate lido do disco; fora do formato, undefined. */
function lerDesempate(bruto: unknown, jogadores: string[]): Desempate | undefined {
  if (!ehObjeto(bruto)) return undefined;
  const { entre, valor, numero, deram } = bruto;
  const gente = (v: unknown): v is string[] => Array.isArray(v) && v.every((p) => typeof p === "string" && jogadores.includes(p));
  if (!gente(entre) || entre.length < 2 || !gente(deram) || !deram.every((p) => entre.includes(p))) return undefined;
  if (!ehInteiro(valor) || !ehInteiro(numero) || numero < 1) return undefined;
  return { entre, valor, numero, deram };
}

/** Confere um leilão lido do disco. Qualquer coisa fora do formato vira "nenhum leilão". */
export function lerLeilao(bruto: unknown): EstadoLeilao | null {
  if (!ehObjeto(bruto)) return null;
  const { etapa, jogadores, saldos, ordem, vez, rodadas, prazo } = bruto;
  if (etapa !== "lance" && etapa !== "revelar" && etapa !== "fim") return null;
  if (!Array.isArray(jogadores) || jogadores.length < MINIMO_DE_JOGADORES) return null;
  if (!jogadores.every((p): p is string => typeof p === "string") || new Set(jogadores).size !== jogadores.length) return null;
  const dinheiro = lerValores(saldos, jogadores);
  if (dinheiro === null || !jogadores.every((p) => p in dinheiro)) return null;
  const todas = CARTAS.map((c) => c.id);
  if (!Array.isArray(ordem) || ordem.length !== todas.length || !todas.every((id) => ordem.includes(id))) return null;
  if (!ehInteiro(vez) || vez >= todas.length) return null;
  if (!Array.isArray(rodadas) || rodadas.length !== vez + 1) return null;
  const lidas: Rodada[] = [];
  for (const r of rodadas as unknown[]) {
    if (!ehObjeto(r)) return null;
    const lances = lerValores(r.lances, jogadores);
    const pagos = lerValores(r.pagos, jogadores);
    if (lances === null || pagos === null || typeof r.sorteio !== "boolean") return null;
    if (r.dono !== null && !(typeof r.dono === "string" && jogadores.includes(r.dono))) return null;
    const desempate = r.desempate === undefined || r.desempate === null ? null : lerDesempate(r.desempate, jogadores);
    if (desempate === undefined) return null;
    lidas.push({ lances, dono: r.dono, sorteio: r.sorteio, pagos, desempate });
  }
  if (prazo !== null && !(typeof prazo === "number" && Number.isFinite(prazo))) return null;
  return { etapa, jogadores, saldos: dinheiro, ordem: ordem as CartaId[], vez, rodadas: lidas, prazo };
}

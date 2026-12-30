import type { LinhaDoPlacar } from "../../compartilhado/quiz";
import {
  DESEJOS_POR_PESSOA,
  MINIMO_DE_AUTORES,
  RESOLUCOES_POR_PESSOA,
  TAMANHO_DA_PALAVRA,
  TAMANHO_DA_RESOLUCAO,
  type Escritas,
  type EtapaDasResolucoes,
  type ResolucoesPublico,
  type TipoDeCarta,
} from "../../compartilhado/resolucoes";
import { sortear } from "../quiz/partida";

/* "De quem é a resolução?", sem rede e sem disco: entra um estado, sai o novo estado (ou null se não pode). */

/** Uma frase na votação: o que é, quem escreveu e em quem cada um votou. */
export interface Carta {
  tipo: TipoDeCarta;
  texto: string;
  /** Quem escreveu. Mais de uma pessoa quando escreveram a mesma coisa. */
  autores: string[];
  /** Quem votou (id) → em quem (id). */
  votos: Record<string, string>;
}

export interface EstadoResolucoes {
  etapa: EtapaDasResolucoes;
  /** O que cada pessoa (id) escreveu. Quem está aqui é quem joga. */
  escritas: Record<string, Escritas>;
  /** As cartas na ordem em que vão para a mesa. Vazio enquanto se escreve. */
  cartas: Carta[];
  /** A posição, em `cartas`, da carta que está na mesa. */
  vez: number;
  /** Com a votação aberta: o instante (ms) em que ela fecha sozinha. Sem prazo marcado, null. */
  prazo: number | null;
}

export function novoJogo(): EstadoResolucoes {
  return { etapa: "escrever", escritas: {}, cartas: [], vez: 0, prazo: null };
}

/** Uma lista de frases: a quantidade certa, com texto e sem espaço sobrando. */
function frases(bruto: unknown, quantas: number): string[] | null {
  if (!Array.isArray(bruto) || bruto.length !== quantas) return null;
  const limpas: string[] = [];
  for (const t of bruto as unknown[]) {
    if (typeof t !== "string") return null;
    const limpa = t.trim();
    if (limpa === "" || limpa.length > TAMANHO_DA_RESOLUCAO) return null;
    limpas.push(limpa);
  }
  return limpas;
}

/** Confere o que veio do celular: três resoluções, três desejos e uma palavra só. Fora disso, null. */
export function escritasValidas(bruto: unknown): Escritas | null {
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return null;
  const { resolucoes, desejos, palavra } = bruto as Record<string, unknown>;
  const r = frases(resolucoes, RESOLUCOES_POR_PESSOA);
  const d = frases(desejos, DESEJOS_POR_PESSOA);
  if (r === null || d === null || typeof palavra !== "string") return null;
  const p = palavra.trim();
  if (p === "" || p.length > TAMANHO_DA_PALAVRA || /\s/.test(p)) return null;
  return { resolucoes: r, desejos: d, palavra: p };
}

/** Entrega (ou troca) o que uma pessoa escreveu. */
export function escrever(j: EstadoResolucoes, pessoa: string, escritas: unknown): EstadoResolucoes | null {
  if (j.etapa !== "escrever") return null;
  const limpas = escritasValidas(escritas);
  if (limpas === null) return null;
  return { ...j, escritas: { ...j.escritas, [pessoa]: limpas } };
}

const jogadores = (j: EstadoResolucoes): string[] => Object.keys(j.escritas);

/** Para saber se duas pessoas escreveram a mesma coisa: sem maiúsculas, acentos, pontuação no fim e espaços a mais. */
const chave = (texto: string): string =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s.!?…]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

/** As cartas de um tipo: uma por frase diferente, com todos os que a escreveram. */
function cartasDe(j: EstadoResolucoes, tipo: TipoDeCarta, textosDe: (e: Escritas) => string[]): Carta[] {
  const porChave = new Map<string, Carta>();
  for (const [pessoa, escritas] of Object.entries(j.escritas)) {
    for (const texto of textosDe(escritas)) {
      const k = chave(texto);
      const igual = porChave.get(k);
      if (igual === undefined) porChave.set(k, { tipo, texto, autores: [pessoa], votos: {} });
      else if (!igual.autores.includes(pessoa)) igual.autores.push(pessoa);
    }
  }
  return [...porChave.values()];
}

/** Todas as cartas do que foi escrito, sem ordem sorteada: resoluções, desejos e palavras. */
function montar(j: EstadoResolucoes): Carta[][] {
  return [
    cartasDe(j, "resolucao", (e) => e.resolucoes),
    cartasDe(j, "desejo", (e) => e.desejos),
    cartasDe(j, "palavra", (e) => [e.palavra]),
  ];
}

/** Quem pode votar na carta: quem joga e não a escreveu. */
const eleitores = (j: EstadoResolucoes, carta: Carta): string[] =>
  jogadores(j).filter((p) => !carta.autores.includes(p));

/** Põe na mesa a carta da posição `vez`. Sem ninguém para votar nela, já aparece revelada. */
function porNaMesa(j: EstadoResolucoes, vez: number): EstadoResolucoes {
  const carta = j.cartas[vez];
  const temVoto = carta !== undefined && eleitores(j, carta).length > 0;
  return { ...j, vez, etapa: temVoto ? "votar" : "revelar", prazo: null };
}

/**
 * Quem conduz libera a votação: tudo vira carta, na ordem resoluções → desejos → palavras,
 * com a ordem dentro de cada grupo sorteada.
 */
export function liberar(j: EstadoResolucoes, aleatorio: () => number = Math.random): EstadoResolucoes | null {
  if (j.etapa !== "escrever") return null;
  if (jogadores(j).length < MINIMO_DE_AUTORES) return null;
  const cartas = montar(j).flatMap((grupo) => sortear(grupo, aleatorio));
  return porNaMesa({ ...j, cartas }, 0);
}

/** Marca até quando a votação aberta fica aberta. */
export function comPrazo(j: EstadoResolucoes, agora: number, tempoMs: number): EstadoResolucoes {
  return j.etapa === "votar" ? { ...j, prazo: agora + tempoMs } : j;
}

/** O tempo da votação aberta já acabou? */
export function tempoEsgotado(j: EstadoResolucoes, agora: number): boolean {
  return j.etapa === "votar" && j.prazo !== null && agora >= j.prazo;
}

/** Fecha a votação da carta da mesa e mostra quem escreveu. */
export function revelar(j: EstadoResolucoes): EstadoResolucoes | null {
  return j.etapa === "votar" ? { ...j, etapa: "revelar", prazo: null } : null;
}

/** Vota (ou troca o voto) na carta da mesa. Quando todos os que podem já votaram, ela é revelada. */
export function votar(j: EstadoResolucoes, pessoa: string, em: string): EstadoResolucoes | null {
  if (j.etapa !== "votar") return null;
  const carta = j.cartas[j.vez];
  if (carta === undefined) return null;
  const podem = eleitores(j, carta);
  if (!podem.includes(pessoa)) return null;
  if (em === pessoa || !jogadores(j).includes(em)) return null;
  const votos = { ...carta.votos, [pessoa]: em };
  const comVoto = { ...j, cartas: j.cartas.map((c, i) => (i === j.vez ? { ...c, votos } : c)) };
  return podem.every((p) => p in votos) ? revelar(comVoto) : comVoto;
}

/** Com a carta revelada: passa para a próxima; na última, vai para o resultado. */
export function avancar(j: EstadoResolucoes): EstadoResolucoes | null {
  if (j.etapa !== "revelar") return null;
  if (j.vez + 1 >= j.cartas.length) return { ...j, etapa: "fim", prazo: null };
  return porNaMesa(j, j.vez + 1);
}

const acertou = (carta: Carta, pessoa: string): boolean => carta.autores.includes(carta.votos[pessoa] ?? "");

/** Um ponto por voto certo, contando só as cartas já reveladas. */
function placar(j: EstadoResolucoes): LinhaDoPlacar[] {
  if (j.etapa === "escrever") return [];
  const reveladas = j.etapa === "fim" ? j.cartas.length : j.vez + (j.etapa === "revelar" ? 1 : 0);
  const pontos = new Map(jogadores(j).map((p) => [p, 0]));
  for (const carta of j.cartas.slice(0, reveladas)) {
    for (const pessoa of Object.keys(carta.votos)) {
      if (acertou(carta, pessoa)) pontos.set(pessoa, (pontos.get(pessoa) ?? 0) + 1);
    }
  }
  return [...pontos].map(([pessoa, p]) => ({ pessoa, pontos: p })).sort((a, b) => b.pontos - a.pontos);
}

/** Quem tem mais pontos. Se ninguém acertou nenhum voto, ninguém ganha. */
export function vencedores(j: EstadoResolucoes): string[] {
  const linhas = placar(j);
  const maior = linhas[0]?.pontos ?? 0;
  return maior > 0 ? linhas.filter((l) => l.pontos === maior).map((l) => l.pessoa) : [];
}

/** O jogo visto por uma pessoa. De quem é a carta e em quem cada um votou só saem com ela revelada. */
export function visaoDasResolucoes(j: EstadoResolucoes, pessoa: string | null, agora: number): ResolucoesPublico {
  const linhas = placar(j);
  const carta = j.etapa === "votar" || j.etapa === "revelar" ? j.cartas[j.vez] : undefined;
  const revelada = j.etapa === "revelar";
  return {
    etapa: j.etapa,
    escreveram: jogadores(j),
    minhas: pessoa === null ? null : (j.escritas[pessoa] ?? null),
    jogadores: j.etapa === "escrever" ? [] : jogadores(j),
    naMesa:
      carta === undefined
        ? null
        : {
            numero: j.vez + 1,
            total: j.cartas.length,
            tipo: carta.tipo,
            texto: carta.texto,
            minha: pessoa !== null && carta.autores.includes(pessoa),
            restaMs: revelada || j.prazo === null ? null : Math.max(0, j.prazo - agora),
            votaram: Object.keys(carta.votos),
            meuVoto: pessoa === null ? null : (carta.votos[pessoa] ?? null),
            autores: revelada ? carta.autores : null,
            acertaram: revelada ? Object.keys(carta.votos).filter((p) => acertou(carta, p)) : null,
            votos: revelada ? Object.entries(carta.votos).map(([quem, em]) => ({ pessoa: quem, em })) : null,
          },
    placar: linhas,
    vencedores: j.etapa === "fim" ? vencedores(j) : null,
  };
}

const ehTexto = (v: unknown): v is string => typeof v === "string";
const TIPOS: readonly unknown[] = ["resolucao", "desejo", "palavra"];

/** Confere um jogo lido do disco. Qualquer coisa fora do formato (até um jogo da versão antiga) vira "nenhum jogo". */
export function lerJogo(bruto: unknown): EstadoResolucoes | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const { etapa, escritas, cartas, vez, prazo } = bruto as Record<string, unknown>;
  if (etapa !== "escrever" && etapa !== "votar" && etapa !== "revelar" && etapa !== "fim") return null;
  if (typeof escritas !== "object" || escritas === null || Array.isArray(escritas)) return null;
  const lidas: Record<string, Escritas> = {};
  for (const [pessoa, dela] of Object.entries(escritas)) {
    const limpas = escritasValidas(dela);
    if (limpas === null) return null;
    lidas[pessoa] = limpas;
  }
  const gente = Object.keys(lidas);
  if (!Array.isArray(cartas)) return null;
  const esperadas = etapa === "escrever" ? 0 : montar({ ...novoJogo(), escritas: lidas }).flat().length;
  if (cartas.length !== esperadas) return null;
  const dadas: Carta[] = [];
  for (const c of cartas as unknown[]) {
    if (typeof c !== "object" || c === null) return null;
    const { tipo, texto, autores, votos } = c as Record<string, unknown>;
    if (!TIPOS.includes(tipo) || !ehTexto(texto)) return null;
    if (!Array.isArray(autores) || autores.length === 0 || !autores.every((a) => ehTexto(a) && gente.includes(a))) return null;
    if (typeof votos !== "object" || votos === null || Array.isArray(votos)) return null;
    const lidos: Record<string, string> = {};
    for (const [quem, em] of Object.entries(votos)) {
      if (!ehTexto(em) || !gente.includes(quem) || !gente.includes(em) || quem === em) return null;
      if ((autores as string[]).includes(quem)) return null;
      lidos[quem] = em;
    }
    dadas.push({ tipo: tipo as TipoDeCarta, texto, autores: autores as string[], votos: lidos });
  }
  if (typeof vez !== "number" || !Number.isInteger(vez) || vez < 0 || vez >= Math.max(1, dadas.length)) return null;
  if (prazo !== null && !(typeof prazo === "number" && Number.isFinite(prazo))) return null;
  return { etapa, escritas: lidas, cartas: dadas, vez, prazo };
}

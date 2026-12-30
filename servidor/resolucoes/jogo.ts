import type { LinhaDoPlacar } from "../../compartilhado/quiz";
import {
  MINIMO_DE_AUTORES,
  RESOLUCOES_POR_PESSOA,
  TAMANHO_DA_RESOLUCAO,
  type EtapaDasResolucoes,
  type ResolucoesPublico,
} from "../../compartilhado/resolucoes";
import { sortear } from "../quiz/partida";

/* "De quem é a resolução?", sem rede e sem disco: entra um estado, sai o novo estado (ou null se não pode). */

/** Uma resolução depois de distribuída: quem escreveu, quem recebeu e em quem essa pessoa apostou. */
export interface Carta {
  autor: string;
  texto: string;
  para: string;
  palpite: string | null;
}

export interface EstadoResolucoes {
  etapa: EtapaDasResolucoes;
  /** O que cada pessoa (id) escreveu. Quem está aqui é quem joga. */
  escritas: Record<string, string[]>;
  /** As resoluções distribuídas, embaralhadas. Vazio enquanto se escreve. */
  cartas: Carta[];
  /** Quem já entregou os palpites. */
  palpitaram: string[];
  /** A ordem em que as cartas são reveladas (índices de `cartas`). */
  ordem: number[];
  /** Na revelação: a posição, em `ordem`, da carta que está na mesa. */
  vez: number;
  /** Na revelação: já se mostrou quem escreveu a carta da mesa? */
  aberta: boolean;
}

export function novoJogo(): EstadoResolucoes {
  return { etapa: "escrever", escritas: {}, cartas: [], palpitaram: [], ordem: [], vez: 0, aberta: false };
}

/** Confere o que veio do celular: as três resoluções, sem espaço sobrando. Fora disso, null. */
export function textosValidos(textos: unknown): string[] | null {
  if (!Array.isArray(textos) || textos.length !== RESOLUCOES_POR_PESSOA) return null;
  const limpos: string[] = [];
  for (const t of textos as unknown[]) {
    if (typeof t !== "string") return null;
    const limpo = t.trim();
    if (limpo === "" || limpo.length > TAMANHO_DA_RESOLUCAO) return null;
    limpos.push(limpo);
  }
  return limpos;
}

/** Entrega (ou troca) as resoluções de uma pessoa. */
export function escrever(j: EstadoResolucoes, pessoa: string, textos: unknown): EstadoResolucoes | null {
  if (j.etapa !== "escrever") return null;
  const limpos = textosValidos(textos);
  if (limpos === null) return null;
  return { ...j, escritas: { ...j.escritas, [pessoa]: limpos } };
}

const autores = (j: EstadoResolucoes): string[] => Object.keys(j.escritas);

/**
 * Mistura tudo e distribui: cada pessoa recebe tantas quantas escreveu, e nunca uma das suas.
 * Tenta ao acaso; se o sorteio não colaborar, passa as resoluções para os vizinhos de uma roda.
 */
export function distribuir(j: EstadoResolucoes, aleatorio: () => number = Math.random): EstadoResolucoes | null {
  if (j.etapa !== "escrever") return null;
  const gente = autores(j);
  if (gente.length < MINIMO_DE_AUTORES) return null;
  const todas = gente.flatMap((autor) => (j.escritas[autor] ?? []).map((texto) => ({ autor, texto })));

  let cartas: Carta[] | null = null;
  for (let tentativa = 0; tentativa < 300 && cartas === null; tentativa++) {
    const mesa = sortear(gente, aleatorio);
    const dadas = sortear(todas, aleatorio).map((c, i) => ({
      ...c,
      para: mesa[i % mesa.length] as string,
      palpite: null,
    }));
    if (dadas.every((c) => c.autor !== c.para)) cartas = dadas;
  }
  if (cartas === null) {
    const n = gente.length;
    cartas = gente.flatMap((autor, i) =>
      (j.escritas[autor] ?? []).map((texto, k) => ({
        autor,
        texto,
        para: gente[(i + 1 + (k % (n - 1))) % n] as string,
        palpite: null,
      })),
    );
  }
  // A posição da carta não pode entregar o autor: embaralha de novo antes de guardar.
  cartas = sortear(cartas, aleatorio);
  return {
    ...j,
    etapa: "adivinhar",
    cartas,
    palpitaram: [],
    ordem: sortear(cartas.map((_, i) => i), aleatorio),
    vez: 0,
    aberta: false,
  };
}

/** Entrega (ou troca) os palpites de uma pessoa: um para cada resolução que ela recebeu. */
export function palpitar(j: EstadoResolucoes, pessoa: string, palpites: Record<string, string>): EstadoResolucoes | null {
  if (j.etapa !== "adivinhar") return null;
  const gente = autores(j);
  if (!gente.includes(pessoa)) return null;
  const minhas = j.cartas.map((c, id) => (c.para === pessoa ? String(id) : null)).filter((id) => id !== null);
  const dadas = Object.keys(palpites);
  if (dadas.length !== minhas.length || !minhas.every((id) => id in palpites)) return null;
  if (!Object.values(palpites).every((quem) => quem !== pessoa && gente.includes(quem))) return null;

  const cartas = j.cartas.map((c, id) => (c.para === pessoa ? { ...c, palpite: palpites[id] as string } : c));
  const palpitaram = j.palpitaram.includes(pessoa) ? j.palpitaram : [...j.palpitaram, pessoa];
  const todos = gente.every((p) => palpitaram.includes(p));
  return { ...j, cartas, palpitaram, etapa: todos ? "revelar" : "adivinhar", vez: 0, aberta: false };
}

/** Quem conduz começa a revelação sem esperar os palpites que faltam. */
export function revelarSemEsperar(j: EstadoResolucoes): EstadoResolucoes | null {
  return j.etapa === "adivinhar" ? { ...j, etapa: "revelar", vez: 0, aberta: false } : null;
}

/** Na revelação: abre a carta da mesa; aberta, passa para a próxima; na última, vai para o resultado. */
export function avancar(j: EstadoResolucoes): EstadoResolucoes | null {
  if (j.etapa !== "revelar") return null;
  if (!j.aberta) return { ...j, aberta: true };
  if (j.vez + 1 >= j.ordem.length) return { ...j, etapa: "fim" };
  return { ...j, vez: j.vez + 1, aberta: false };
}

/** Um ponto por palpite certo, contando só as cartas já abertas. */
function placar(j: EstadoResolucoes): LinhaDoPlacar[] {
  if (j.etapa === "escrever") return [];
  const abertas = j.etapa === "fim" ? j.ordem.length : j.etapa === "revelar" ? j.vez + (j.aberta ? 1 : 0) : 0;
  const pontos = new Map(autores(j).map((p) => [p, 0]));
  for (const id of j.ordem.slice(0, abertas)) {
    const c = j.cartas[id];
    if (c !== undefined && c.palpite === c.autor) pontos.set(c.para, (pontos.get(c.para) ?? 0) + 1);
  }
  return [...pontos].map(([pessoa, p]) => ({ pessoa, pontos: p })).sort((a, b) => b.pontos - a.pontos);
}

/** O jogo visto por uma pessoa. De quem é cada resolução só sai com a carta aberta. */
export function visaoDasResolucoes(j: EstadoResolucoes, pessoa: string | null): ResolucoesPublico {
  const linhas = placar(j);
  const maior = linhas[0]?.pontos ?? 0;
  const naMesa = j.etapa === "revelar" ? j.cartas[j.ordem[j.vez] as number] : undefined;
  return {
    etapa: j.etapa,
    escreveram: autores(j),
    minhas: pessoa === null ? null : (j.escritas[pessoa] ?? null),
    jogadores: j.etapa === "escrever" ? [] : autores(j),
    recebidas: j.cartas
      .map((c, id) => ({ c, id }))
      .filter(({ c }) => c.para === pessoa)
      .map(({ c, id }) => ({ id, texto: c.texto, palpite: c.palpite })),
    palpitaram: j.palpitaram,
    naMesa:
      naMesa === undefined
        ? null
        : {
            numero: j.vez + 1,
            total: j.ordem.length,
            texto: naMesa.texto,
            para: naMesa.para,
            palpite: naMesa.palpite,
            aberta: j.aberta,
            autor: j.aberta ? naMesa.autor : null,
            acertou: j.aberta ? naMesa.palpite === naMesa.autor : null,
            minha: naMesa.autor === pessoa,
          },
    placar: linhas,
    vencedores: j.etapa === "fim" ? (maior > 0 ? linhas.filter((l) => l.pontos === maior).map((l) => l.pessoa) : []) : null,
  };
}

const ehTexto = (v: unknown): v is string => typeof v === "string";

/** Confere um jogo lido do disco. Qualquer coisa fora do formato vira "nenhum jogo". */
export function lerJogo(bruto: unknown): EstadoResolucoes | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const { etapa, escritas, cartas, palpitaram, ordem, vez, aberta } = bruto as Record<string, unknown>;
  if (etapa !== "escrever" && etapa !== "adivinhar" && etapa !== "revelar" && etapa !== "fim") return null;
  if (typeof escritas !== "object" || escritas === null || Array.isArray(escritas)) return null;
  const lidas: Record<string, string[]> = {};
  for (const [pessoa, textos] of Object.entries(escritas)) {
    const limpos = textosValidos(textos);
    if (limpos === null) return null;
    lidas[pessoa] = limpos;
  }
  const gente = Object.keys(lidas);
  if (!Array.isArray(cartas) || cartas.length !== (etapa === "escrever" ? 0 : gente.length * RESOLUCOES_POR_PESSOA)) {
    return null;
  }
  const dadas: Carta[] = [];
  for (const c of cartas as unknown[]) {
    if (typeof c !== "object" || c === null) return null;
    const { autor, texto, para, palpite } = c as Record<string, unknown>;
    if (!ehTexto(autor) || !ehTexto(texto) || !ehTexto(para)) return null;
    if (palpite !== null && !ehTexto(palpite)) return null;
    if (!gente.includes(autor) || !gente.includes(para) || autor === para) return null;
    dadas.push({ autor, texto, para, palpite });
  }
  if (!Array.isArray(palpitaram) || !palpitaram.every((p) => ehTexto(p) && gente.includes(p))) return null;
  if (!Array.isArray(ordem) || ordem.length !== dadas.length) return null;
  if (![...ordem].sort((a, b) => Number(a) - Number(b)).every((id, i) => id === i)) return null;
  if (typeof vez !== "number" || !Number.isInteger(vez) || vez < 0 || vez >= Math.max(1, dadas.length)) return null;
  if (typeof aberta !== "boolean") return null;
  return { etapa, escritas: lidas, cartas: dadas, palpitaram: palpitaram as string[], ordem: ordem as number[], vez, aberta };
}

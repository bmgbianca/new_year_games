import {
  LIMITE_COM_EMPATE,
  MESES,
  PERGUNTAS_DO_QUIZ,
  TAMANHO_DA_RESPOSTA,
  type EtapaDoQuiz,
  type LinhaDoPlacar,
  type QuizPublico,
} from "../../compartilhado/quiz";
import { acertou } from "./conferir";
import type { Pergunta } from "./perguntas";

/* Uma partida do quiz, sem rede e sem disco: entra um estado, sai o novo estado (ou null se não pode). */

export interface EstadoQuiz {
  /** As perguntas sorteadas para esta partida, já na ordem em que saem (15 no máximo). */
  perguntas: Pergunta[];
  /** Índice da pergunta atual. */
  rodada: number;
  etapa: EtapaDoQuiz;
  /** Uma entrada por rodada já aberta: o que cada pessoa (id) respondeu. */
  respostas: Record<string, string>[];
  /** Uma entrada por rodada já aberta: de quem (id) quem conduz contou a resposta como certa. */
  validadas: string[][];
  /** O instante (relógio do servidor, em ms) em que a pergunta aberta fecha sozinha; null = sem tempo. */
  prazo: number | null;
}

/** Embaralha uma cópia da lista. */
export function sortear<T>(lista: readonly T[], aleatorio: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j] as T, copia[i] as T];
  }
  return copia;
}

/** Começa uma partida com as perguntas já sorteadas. Sem perguntas, não há partida. */
export function novaPartida(sorteadas: Pergunta[]): EstadoQuiz | null {
  if (sorteadas.length === 0) return null;
  return {
    perguntas: sorteadas.slice(0, LIMITE_COM_EMPATE),
    rodada: 0,
    etapa: "pergunta",
    respostas: [{}],
    validadas: [[]],
    prazo: null,
  };
}

/** Dá à pergunta aberta o tempo para responder, contado a partir de agora. */
export function comPrazo(q: EstadoQuiz, agora: number, tempoMs: number): EstadoQuiz {
  return q.etapa === "pergunta" ? { ...q, prazo: agora + tempoMs } : q;
}

/** O tempo da pergunta aberta acabou? */
export function tempoEsgotado(q: EstadoQuiz, agora: number): boolean {
  return q.etapa === "pergunta" && q.prazo !== null && agora >= q.prazo;
}

const atual = (q: EstadoQuiz): Pergunta => q.perguntas[q.rodada] as Pergunta;
const dadas = (q: EstadoQuiz): Record<string, string> => q.respostas[q.rodada] ?? {};

/** A resposta desta pessoa na rodada `i` vale ponto? (O app aceitou, ou quem conduz validou.) */
function valeu(q: EstadoQuiz, i: number, pessoa: string): boolean {
  const resposta = q.respostas[i]?.[pessoa];
  if (resposta === undefined) return false;
  return acertou(q.perguntas[i] as Pergunta, resposta) || (q.validadas[i] ?? []).includes(pessoa);
}

/** A resposta tem a forma que a pergunta pede? (Não diz se está certa.) */
export function respostaValida(pergunta: Pergunta, resposta: string): boolean {
  if (pergunta.tipo === "mes") return /^([1-9]|1[0-2])$/.test(resposta);
  if (pergunta.tipo === "opcoes") return (pergunta.opcoes ?? []).includes(resposta);
  return resposta.trim() !== "" && resposta.length <= TAMANHO_DA_RESPOSTA;
}

/** Guarda (ou troca) a resposta de uma pessoa na rodada aberta. */
export function responder(q: EstadoQuiz, pessoa: string, resposta: string): EstadoQuiz | null {
  if (q.etapa !== "pergunta") return null;
  const respostas = [...q.respostas];
  respostas[q.rodada] = { ...dadas(q), [pessoa]: resposta };
  return { ...q, respostas };
}

/** Todo mundo que está jogando já respondeu esta rodada? */
export function todosResponderam(q: EstadoQuiz, jogando: string[]): boolean {
  return jogando.length > 0 && jogando.every((pessoa) => pessoa in dadas(q));
}

export function revelar(q: EstadoQuiz): EstadoQuiz | null {
  return q.etapa === "pergunta" ? { ...q, etapa: "resposta", prazo: null } : null;
}

/**
 * Quem conduz conta como certa (vale = true) ou volta atrás (false) uma resposta digitada que o app
 * recusou. Só com a resposta revelada, e só de quem respondeu.
 */
export function validar(q: EstadoQuiz, pessoa: string, vale: boolean): EstadoQuiz | null {
  if (q.etapa !== "resposta" || atual(q).tipo !== "texto") return null;
  const resposta = dadas(q)[pessoa];
  if (resposta === undefined || acertou(atual(q), resposta)) return null;
  const antes = q.validadas[q.rodada] ?? [];
  const validadas = [...q.validadas];
  validadas[q.rodada] = vale ? [...new Set([...antes, pessoa])] : antes.filter((p) => p !== pessoa);
  return { ...q, validadas };
}

/** Pontos das rodadas já reveladas, do maior para o menor (empate: quem respondeu primeiro na partida). */
function placar(q: EstadoQuiz): LinhaDoPlacar[] {
  const reveladas = q.etapa === "pergunta" ? q.rodada : q.rodada + 1;
  const pontos = new Map<string, number>();
  q.respostas.forEach((rodada, i) => {
    for (const pessoa of Object.keys(rodada)) {
      const ponto = i < reveladas && valeu(q, i, pessoa) ? 1 : 0;
      pontos.set(pessoa, (pontos.get(pessoa) ?? 0) + ponto);
    }
  });
  return [...pontos].map(([pessoa, p]) => ({ pessoa, pontos: p })).sort((a, b) => b.pontos - a.pontos);
}

/** Quem está na frente: no resultado, são os vencedores (mais de um = empate). */
export function lideres(q: EstadoQuiz): string[] {
  const linhas = placar(q);
  return linhas.filter((l) => l.pontos === linhas[0]?.pontos).map((l) => l.pessoa);
}

/** Com a resposta desta rodada revelada, a partida acaba aqui? */
function acabaAqui(q: EstadoQuiz): boolean {
  const feitas = q.rodada + 1;
  if (feitas >= q.perguntas.length) return true;
  if (feitas < PERGUNTAS_DO_QUIZ) return false;
  return lideres(q).length <= 1;
}

/** Da resposta revelada para a próxima pergunta, ou para o resultado. */
export function avancar(q: EstadoQuiz): EstadoQuiz | null {
  if (q.etapa !== "resposta") return null;
  if (acabaAqui(q)) return { ...q, etapa: "fim" };
  return {
    ...q,
    rodada: q.rodada + 1,
    etapa: "pergunta",
    respostas: [...q.respostas, {}],
    validadas: [...q.validadas, []],
    prazo: null,
  };
}

/** A partida vista por uma pessoa. A resposta certa só sai depois de revelada. */
export function visaoDoQuiz(q: EstadoQuiz, pessoa: string | null, agora: number = Date.now()): QuizPublico {
  const pergunta = atual(q);
  const revelada = q.etapa !== "pergunta";
  const desempate = q.rodada >= PERGUNTAS_DO_QUIZ;
  return {
    etapa: q.etapa,
    rodada: q.rodada + 1,
    previstas: desempate ? q.rodada + 1 : Math.min(PERGUNTAS_DO_QUIZ, q.perguntas.length),
    desempate,
    pergunta: { tipo: pergunta.tipo, texto: pergunta.texto, imagem: pergunta.imagem, opcoes: pergunta.opcoes },
    restaMs: revelada || q.prazo === null ? null : Math.max(0, q.prazo - agora),
    responderam: Object.keys(dadas(q)),
    minhaResposta: pessoa === null ? null : (dadas(q)[pessoa] ?? null),
    gabarito: !revelada
      ? null
      : pergunta.tipo === "mes"
        ? (MESES[Number(pergunta.respostas[0]) - 1] ?? null)
        : (pergunta.respostas[0] ?? null),
    acertaram: revelada ? Object.keys(dadas(q)).filter((quem) => valeu(q, q.rodada, quem)) : null,
    escritas:
      revelada && pergunta.tipo === "texto"
        ? Object.entries(dadas(q)).map(([quem, resposta]) => ({
            pessoa: quem,
            resposta,
            certa: valeu(q, q.rodada, quem),
            validada: !acertou(pergunta, resposta) && (q.validadas[q.rodada] ?? []).includes(quem),
          }))
        : null,
    placar: placar(q),
    ultima: q.etapa === "resposta" && acabaAqui(q),
    vencedores: q.etapa === "fim" ? lideres(q) : null,
  };
}

const ehTexto = (v: unknown): v is string => typeof v === "string";

function lerPergunta(bruto: unknown): Pergunta | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const { tipo, texto, imagem, opcoes, respostas } = bruto as Record<string, unknown>;
  if (tipo !== "mes" && tipo !== "texto" && tipo !== "opcoes") return null;
  if (!ehTexto(texto)) return null;
  if (imagem !== null && !ehTexto(imagem)) return null;
  if (opcoes !== null && !(Array.isArray(opcoes) && opcoes.every(ehTexto))) return null;
  if (!Array.isArray(respostas) || respostas.length === 0 || !respostas.every(ehTexto)) return null;
  return { tipo, texto, imagem, opcoes, respostas };
}

/** Confere uma partida lida do disco. Qualquer coisa fora do formato vira "nenhuma partida". */
export function lerPartida(bruto: unknown): EstadoQuiz | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const { perguntas, rodada, etapa, respostas, validadas, prazo } = bruto as Record<string, unknown>;
  if (prazo !== null && !(typeof prazo === "number" && Number.isFinite(prazo))) return null;
  if (etapa !== "pergunta" && etapa !== "resposta" && etapa !== "fim") return null;
  if (!Array.isArray(perguntas) || perguntas.length === 0 || perguntas.length > LIMITE_COM_EMPATE) return null;
  const lidas = perguntas.map(lerPergunta);
  if (lidas.some((p) => p === null)) return null;
  if (typeof rodada !== "number" || !Number.isInteger(rodada) || rodada < 0 || rodada >= perguntas.length) return null;
  if (!Array.isArray(respostas) || respostas.length !== rodada + 1) return null;
  for (const r of respostas as unknown[]) {
    if (typeof r !== "object" || r === null || !Object.values(r).every(ehTexto)) return null;
  }
  if (!Array.isArray(validadas) || validadas.length !== rodada + 1) return null;
  if (!validadas.every((v: unknown) => Array.isArray(v) && v.every(ehTexto))) return null;
  return {
    perguntas: lidas as Pergunta[],
    rodada,
    etapa,
    respostas: respostas as Record<string, string>[],
    validadas: validadas as string[][],
    prazo,
  };
}

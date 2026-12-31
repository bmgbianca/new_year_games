import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { ehAmuleto, ehCor } from "../compartilhado/catalogo";
import { BRINCADEIRAS, type Campeoes, type Entenderam, type Participante } from "../compartilhado/tipos";
import { estadoInicial, type EstadoFesta, type Lugar } from "./festa";
import { lerLeilao } from "./leilao/jogo";
import { lerPartida } from "./quiz/partida";
import { lerJogo } from "./resolucoes/jogo";

/* O estado da festa num arquivo, para sobreviver a reinícios do servidor. */

function lerLugar(bruto: unknown): Lugar | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const { sessao, amuleto, cor, pronta } = bruto as Record<string, unknown>;
  if (typeof sessao !== "string" || sessao === "") return null;
  if (amuleto !== null && !ehAmuleto(amuleto)) return null;
  if (cor !== null && !ehCor(cor)) return null;
  if (typeof pronta !== "boolean") return null;
  if (pronta && (amuleto === null || cor === null)) return null;
  return { sessao, amuleto, cor, pronta };
}

/** Os vencedores gravados: só brincadeiras que existem e pessoas da lista. */
function lerCampeoes(bruto: unknown, participantes: Participante[]): Campeoes {
  const campeoes: Campeoes = {};
  if (typeof bruto !== "object" || bruto === null) return campeoes;
  for (const brincadeira of BRINCADEIRAS) {
    const lista = (bruto as Record<string, unknown>)[brincadeira];
    if (!Array.isArray(lista)) continue;
    campeoes[brincadeira] = participantes.map((p) => p.id).filter((id) => lista.includes(id));
  }
  return campeoes;
}

/** Quem tocou em "Ok, entendi", gravado: só brincadeiras que existem e pessoas da lista, na ordem dela. */
function lerEntenderam(bruto: unknown, participantes: Participante[]): Entenderam {
  const entenderam: Entenderam = {};
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return entenderam;
  for (const brincadeira of BRINCADEIRAS) {
    const lista = (bruto as Record<string, unknown>)[brincadeira];
    if (!Array.isArray(lista)) continue;
    entenderam[brincadeira] = participantes.map((p) => p.id).filter((id) => lista.includes(id));
  }
  return entenderam;
}

/**
 * Lê o estado gravado. Nunca lança: arquivo ausente, ilegível ou de uma lista antiga de
 * participantes vira um estado válido, com o que não serve descartado.
 */
export function carregar(arquivo: string, participantes: Participante[]): EstadoFesta {
  let bruto: unknown;
  try {
    bruto = JSON.parse(readFileSync(arquivo, "utf8"));
  } catch {
    return estadoInicial();
  }
  if (typeof bruto !== "object" || bruto === null) return estadoInicial();

  const { fase, lugares, quiz, resolucoes, leilao, campeoes, entenderam } = bruto as Record<string, unknown>;
  const estado = estadoInicial();
  estado.campeoes = lerCampeoes(campeoes, participantes);
  estado.entenderam = lerEntenderam(entenderam, participantes);
  if (fase === "hub") estado.fase = "hub";
  // A partida do quiz só existe com as brincadeiras abertas.
  if (estado.fase === "hub") estado.quiz = lerPartida(quiz);
  // Uma brincadeira de cada vez: com uma partida do quiz retomada, não há resoluções.
  if (estado.fase === "hub" && estado.quiz === null) estado.resolucoes = lerJogo(resolucoes);
  if (estado.fase === "hub" && estado.quiz === null && estado.resolucoes === null) estado.leilao = lerLeilao(leilao);
  if (typeof lugares !== "object" || lugares === null) return estado;

  const sessoes = new Set<string>();
  const amuletos = new Set<string>();
  for (const pessoa of participantes) {
    const lugar = lerLugar((lugares as Record<string, unknown>)[pessoa.id]);
    if (lugar === null) continue;
    if (sessoes.has(lugar.sessao)) continue;
    if (lugar.amuleto !== null && amuletos.has(lugar.amuleto)) continue;
    sessoes.add(lugar.sessao);
    if (lugar.amuleto !== null) amuletos.add(lugar.amuleto);
    estado.lugares[pessoa.id] = lugar;
  }
  return estado;
}

/** Grava de forma atômica: escreve ao lado e troca de nome, para nunca deixar um arquivo pela metade. */
export function salvar(arquivo: string, estado: EstadoFesta): void {
  mkdirSync(dirname(arquivo), { recursive: true });
  const temporario = `${arquivo}.tmp`;
  writeFileSync(temporario, JSON.stringify(estado));
  renameSync(temporario, arquivo);
}

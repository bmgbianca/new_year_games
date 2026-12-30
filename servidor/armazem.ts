import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { ehAmuleto, ehCor } from "../compartilhado/catalogo";
import type { Participante } from "../compartilhado/tipos";
import { estadoInicial, type EstadoFesta, type Lugar } from "./festa";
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

  const { fase, lugares, quiz, resolucoes } = bruto as Record<string, unknown>;
  const estado = estadoInicial();
  if (fase === "hub") estado.fase = "hub";
  // A partida do quiz só existe com as brincadeiras abertas.
  if (estado.fase === "hub") estado.quiz = lerPartida(quiz);
  // Uma brincadeira de cada vez: com uma partida do quiz retomada, não há resoluções.
  if (estado.fase === "hub" && estado.quiz === null) estado.resolucoes = lerJogo(resolucoes);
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

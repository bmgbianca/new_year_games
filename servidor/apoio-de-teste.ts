import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io, type Socket } from "socket.io-client";
import type { Acao, EstadoPublico, Participante, Resposta } from "../compartilhado/tipos";
import { criarApp } from "./app";
import type { Pergunta } from "./quiz/perguntas";
import { ligarRede } from "./rede";

/* Só para os testes: sobe um servidor de verdade numa porta livre e simula celulares. */

export const CHAVE = "segredo";

export const PARTICIPANTES_DE_TESTE: Participante[] = [
  { id: "ana", nome: "Ana", artigo: "a", foto: null, conduz: true },
  { id: "beto", nome: "Beto", artigo: "o", foto: null, conduz: false },
  { id: "caio", nome: "Caio", artigo: "o", foto: null, conduz: false },
];

export const pastaTemporaria = () => mkdtempSync(join(tmpdir(), "virada-"));

export interface Servidor {
  url: string;
  arquivo: string;
  fechar(): Promise<void>;
}

export async function subir(
  opcoes: {
    arquivo?: string;
    pastaFotos?: string;
    pastaWeb?: string | null;
    pastaImagensDoQuiz?: string;
    perguntas?: () => Pergunta[];
    tempoDoQuizMs?: number;
    tempoDeVotoMs?: number;
    tempoDeLanceMs?: number;
    ipDaRede?: () => string | null;
  } = {},
): Promise<Servidor> {
  const arquivo = opcoes.arquivo ?? join(pastaTemporaria(), "festa.json");
  const app = criarApp({
    chave: CHAVE,
    pastaFotos: opcoes.pastaFotos ?? pastaTemporaria(),
    pastaImagensDoQuiz: opcoes.pastaImagensDoQuiz ?? pastaTemporaria(),
    pastaWeb: opcoes.pastaWeb ?? null,
    ipDaRede: opcoes.ipDaRede ?? (() => "192.168.7.7"),
  });
  const http = createServer(app);
  const rede = ligarRede(http, {
    chave: CHAVE,
    participantes: PARTICIPANTES_DE_TESTE,
    arquivo,
    perguntas: opcoes.perguntas,
    tempoDoQuizMs: opcoes.tempoDoQuizMs,
    tempoDeVotoMs: opcoes.tempoDeVotoMs,
    tempoDeLanceMs: opcoes.tempoDeLanceMs,
  });
  await new Promise<void>((pronto) => http.listen(0, pronto));
  const { port } = http.address() as AddressInfo;
  return { url: `http://localhost:${port}`, arquivo, fechar: () => rede.fechar() };
}

export interface Celular {
  socket: Socket;
  agir(acao: Acao): Promise<Resposta>;
  agirCru(dados: unknown): Promise<Resposta>;
  /** O estado mais recente que satisfaz o predicado: o que já chegou, ou o próximo, em até 1s. */
  estado(serve?: (e: EstadoPublico) => boolean): Promise<EstadoPublico>;
  erroDeConexao(): Promise<string>;
  fechar(): void;
}

export function celular(url: string, sessao: string, chave: string = CHAVE): Celular {
  const socket = io(url, { auth: { chave, sessao }, reconnection: false, forceNew: true });
  let ultimo: EstadoPublico | null = null;
  const esperando = new Set<(e: EstadoPublico) => void>();
  socket.on("estado", (e: EstadoPublico) => {
    ultimo = e;
    for (const avisar of [...esperando]) avisar(e);
  });

  const agirCru = (dados: unknown) =>
    new Promise<Resposta>((resolver, rejeitar) => {
      const limite = setTimeout(() => rejeitar(new Error("ação sem resposta em 1s")), 1000);
      socket.emit("acao", dados, (resposta: Resposta) => {
        clearTimeout(limite);
        resolver(resposta);
      });
    });

  return {
    socket,
    agirCru,
    agir: (acao) => agirCru(acao),
    estado: (serve = () => true) =>
      new Promise((resolver, rejeitar) => {
        if (ultimo !== null && serve(ultimo)) return resolver(ultimo);
        const avisar = (e: EstadoPublico) => {
          if (!serve(e)) return;
          clearTimeout(limite);
          esperando.delete(avisar);
          resolver(e);
        };
        const limite = setTimeout(() => {
          esperando.delete(avisar);
          rejeitar(new Error("o estado esperado não chegou em 1s"));
        }, 1000);
        esperando.add(avisar);
      }),
    erroDeConexao: () =>
      new Promise((resolver, rejeitar) => {
        const limite = setTimeout(() => rejeitar(new Error("sem erro de conexão em 1s")), 1000);
        socket.once("connect_error", (erro) => {
          clearTimeout(limite);
          resolver(erro.message);
        });
        socket.once("connect", () => {
          clearTimeout(limite);
          rejeitar(new Error("conectou, mas devia ter sido recusado"));
        });
      }),
    fechar: () => socket.close(),
  };
}

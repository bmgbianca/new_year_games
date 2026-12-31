import type { Server as ServidorHttp } from "node:http";
import { Server } from "socket.io";
import type { Participante, Resposta } from "../compartilhado/tipos";
import { carregar, salvar } from "./armazem";
import { aplicar, esgotarTempo, proximoPrazo, visaoPublica, type EstadoFesta } from "./festa";
import { lerAcao } from "./ler-acao";
import { sortear } from "./quiz/partida";
import type { Pergunta } from "./quiz/perguntas";
import { iguais } from "./segredo";

/**
 * A parte ao vivo: confere a chave, liga cada conexão a uma sessão de aparelho, aplica as ações
 * e manda a cada celular a sua visão da festa.
 */
export function ligarRede(
  http: ServidorHttp,
  o: {
    chave: string;
    participantes: Participante[];
    arquivo: string;
    /** Lê as perguntas do quiz na hora de começar uma partida (o arquivo pode ter mudado). */
    perguntas?: () => Pergunta[];
    /** Quanto tempo cada pergunta do quiz fica aberta (o padrão são 30 segundos). */
    tempoDoQuizMs?: number;
    /** Quanto tempo cada votação das resoluções fica aberta (o padrão são 15 segundos). */
    tempoDeVotoMs?: number;
    /** Quanto tempo cada carta do leilão fica aberta para lances (o padrão são 30 segundos). */
    tempoDeLanceMs?: number;
  },
): { fechar(): Promise<void> } {
  const io = new Server(http, { maxHttpBufferSize: 10_000 });
  let estado = carregar(o.arquivo, o.participantes);
  /** Quantas conexões abertas cada sessão tem (duas abas do mesmo aparelho contam duas). */
  const conexoes = new Map<string, number>();

  io.use((socket, seguir) => {
    const { chave, sessao } = (socket.handshake.auth ?? {}) as Record<string, unknown>;
    if (!iguais(chave, o.chave)) return seguir(new Error("chave"));
    if (typeof sessao !== "string" || sessao.length < 8 || sessao.length > 64) return seguir(new Error("sessao"));
    socket.data.sessao = sessao;
    seguir();
  });

  function difundir(): void {
    const conectadas = new Set(conexoes.keys());
    const agora = Date.now();
    for (const socket of io.of("/").sockets.values()) {
      socket.emit("estado", visaoPublica(estado, socket.data.sessao as string, conectadas, o.participantes, agora));
    }
  }

  /** O despertador da pergunta (ou da votação) aberta: toca quando o tempo dela acaba. */
  let despertador: ReturnType<typeof setTimeout> | undefined;
  function agendar(): void {
    clearTimeout(despertador);
    despertador = undefined;
    const prazo = proximoPrazo(estado);
    if (prazo === null) return;
    despertador = setTimeout(
      () => trocar(esgotarTempo(estado, Date.now(), Math.random, o.tempoDeLanceMs)),
      Math.max(0, prazo - Date.now()),
    );
  }

  /** Passa a valer um novo estado: grava, acerta o despertador e avisa todos os celulares. */
  function trocar(novo: EstadoFesta): void {
    if (novo !== estado) {
      estado = novo;
      try {
        salvar(o.arquivo, estado);
      } catch (erro) {
        // A festa segue pela memória; só se perde a retomada depois de um reinício.
        console.error("Não consegui gravar o estado da festa:", erro);
      }
      difundir();
    }
    agendar();
  }
  // Uma partida retomada do disco pode ter uma pergunta (ou uma votação) aberta, até com o tempo já vencido.
  agendar();

  io.on("connection", (socket) => {
    const sessao = socket.data.sessao as string;
    conexoes.set(sessao, (conexoes.get(sessao) ?? 0) + 1);
    difundir();

    socket.on("disconnect", () => {
      const restantes = (conexoes.get(sessao) ?? 1) - 1;
      if (restantes > 0) conexoes.set(sessao, restantes);
      else conexoes.delete(sessao);
      difundir();
    });

    socket.on("acao", (dados: unknown, responder: unknown) => {
      const devolver = (resposta: Resposta) => {
        if (typeof responder === "function") responder(resposta);
      };
      const acao = lerAcao(dados);
      if (acao === null) return devolver({ ok: false, motivo: "acao-invalida" });
      // O sorteio é feito aqui, fora das regras: embaralha as perguntas e também as opções de cada uma.
      const sorteadas =
        acao.tipo === "quizComecar"
          ? sortear(o.perguntas?.() ?? []).map((p) => (p.opcoes === null ? p : { ...p, opcoes: sortear(p.opcoes) }))
          : [];
      const resultado = aplicar(estado, sessao, acao, o.participantes, {
        sorteadas,
        agora: Date.now(),
        tempoMs: o.tempoDoQuizMs,
        tempoDeVotoMs: o.tempoDeVotoMs,
        tempoDeLanceMs: o.tempoDeLanceMs,
      });
      if (!resultado.ok) return devolver({ ok: false, motivo: resultado.motivo });
      trocar(resultado.estado);
      devolver({ ok: true });
    });
  });

  return {
    fechar: async () => {
      clearTimeout(despertador);
      await io.close();
    },
  };
}

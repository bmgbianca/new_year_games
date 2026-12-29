import type { Server as ServidorHttp } from "node:http";
import { Server } from "socket.io";
import type { Participante, Resposta } from "../compartilhado/tipos";
import { carregar, salvar } from "./armazem";
import { aplicar, visaoPublica } from "./festa";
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
    for (const socket of io.of("/").sockets.values()) {
      socket.emit("estado", visaoPublica(estado, socket.data.sessao as string, conectadas, o.participantes));
    }
  }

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
      const resultado = aplicar(estado, sessao, acao, o.participantes, sorteadas);
      if (!resultado.ok) return devolver({ ok: false, motivo: resultado.motivo });
      if (resultado.estado !== estado) {
        estado = resultado.estado;
        try {
          salvar(o.arquivo, estado);
        } catch (erro) {
          // A festa segue pela memória; só se perde a retomada depois de um reinício.
          console.error("Não consegui gravar o estado da festa:", erro);
        }
        difundir();
      }
      devolver({ ok: true });
    });
  });

  return {
    fechar: async () => {
      await io.close();
    },
  };
}

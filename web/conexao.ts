import { useSyncExternalStore } from "react";
import { io, type Socket } from "socket.io-client";
import type { Acao, EstadoPublico, Resposta } from "../compartilhado/tipos";
import { esquecerChave, lerChave, sessaoDoAparelho, type Guardas } from "./memoria";

export type Situacao = "sem-chave" | "conectando" | "ligada" | "reconectando";

export interface Retrato {
  situacao: Situacao;
  estado: EstadoPublico | null;
  chave: string | null;
}

export interface Festa {
  retrato(): Retrato;
  assinar(ouvinte: () => void): () => void;
  agir(acao: Acao): Promise<Resposta>;
  /** Tenta reconectar já, se estiver desconectada (o celular voltou do bloqueio de tela). */
  acordar(): void;
  fechar(): void;
}

const SEM_CONEXAO: Resposta = { ok: false, motivo: "sem-conexao" };

/** A ligação deste celular com a festa, sem nada de React: dá para testar contra um servidor de verdade. */
export function ligarFesta(o: {
  guardas: Guardas;
  endereco: { hash: string };
  base?: string;
  /** Só para testes: o `fetch` a usar e quanto esperar pelo cookie das fotos antes de seguir sem ele. */
  buscar?: typeof fetch;
  esperaDoPasse?: number;
}): Festa {
  const base = o.base ?? "";
  const buscar = o.buscar ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const esperaDoPasse = o.esperaDoPasse ?? 4000;
  const chave = lerChave(o.endereco, o.guardas);
  let atual: Retrato = { situacao: chave === null ? "sem-chave" : "conectando", estado: null, chave };
  const ouvintes = new Set<() => void>();
  let socket: Socket | null = null;
  let fechada = false;
  let temPasse = false;

  function mudar(parte: Partial<Retrato>): void {
    if (fechada) return;
    atual = { ...atual, ...parte };
    for (const ouvinte of [...ouvintes]) ouvinte();
  }

  /** A chave não vale (errada ou de outra festa): esquece e para de tentar. */
  function recusar(): void {
    esquecerChave(o.guardas);
    socket?.close();
    socket = null;
    mudar({ situacao: "sem-chave", estado: null, chave: null });
  }

  /** Troca a chave pelo cookie que libera as fotos. */
  async function pedirPasse(): Promise<void> {
    if (temPasse || chave === null) return;
    try {
      const resposta = await buscar(`${base}/api/chave`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chave }),
        // Num Wi-Fi ruim o pedido pode ficar pendurado: desiste e deixa a conexão ao vivo seguir.
        signal: AbortSignal.timeout(esperaDoPasse),
      });
      if (resposta.status === 401) recusar();
      else if (resposta.ok) temPasse = true;
    } catch {
      // Sem rede ou sem resposta agora: tenta de novo quando a conexão ao vivo ligar.
    }
  }

  function conectar(): void {
    if (fechada || chave === null || atual.situacao === "sem-chave") return;
    const novo = io(base || undefined, { auth: { chave, sessao: sessaoDoAparelho(o.guardas) } });
    socket = novo;
    novo.on("connect", () => {
      mudar({ situacao: "ligada" });
      void pedirPasse();
    });
    novo.on("disconnect", () => {
      if (socket === novo) mudar({ situacao: "reconectando" });
    });
    novo.on("connect_error", (erro) => {
      if (erro.message === "chave") recusar();
      else if (socket === novo) mudar({ situacao: atual.estado === null ? "conectando" : "reconectando" });
    });
    novo.on("estado", (estado: EstadoPublico) => mudar({ estado }));
  }

  if (chave !== null) void pedirPasse().then(conectar);

  return {
    retrato: () => atual,
    assinar: (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    agir: (acao) =>
      new Promise((resolver) => {
        if (socket === null || !socket.connected) return resolver(SEM_CONEXAO);
        socket.timeout(5000).emit("acao", acao, (erro: Error | null, resposta: Resposta) => {
          resolver(erro ? SEM_CONEXAO : resposta);
        });
      }),
    acordar: () => {
      if (socket !== null && !socket.connected) socket.connect();
    },
    fechar: () => {
      fechada = true;
      socket?.close();
      socket = null;
    },
  };
}

let unica: Festa | null = null;

/** A festa deste navegador: uma só por página, criada na primeira vez que alguém pede. */
function festaDoNavegador(): Festa {
  if (unica !== null) return unica;
  const festa = ligarFesta({
    guardas: { local: window.localStorage, aba: window.sessionStorage },
    endereco: window.location,
  });
  unica = festa;
  // A chave já está guardada: tira do endereço para não ficar à vista nem no histórico.
  if (window.location.hash) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") festa.acordar();
  });
  window.addEventListener("online", () => festa.acordar());
  // Ler o QR code de novo com a página já aberta só muda o trecho depois do "#": recarrega para valer.
  window.addEventListener("hashchange", () => {
    if (/[#&]k=/.test(window.location.hash)) window.location.reload();
  });
  return festa;
}

export function useFesta(): Retrato & { agir(acao: Acao): Promise<Resposta> } {
  const festa = festaDoNavegador();
  const retrato = useSyncExternalStore(festa.assinar, festa.retrato);
  return { ...retrato, agir: festa.agir };
}

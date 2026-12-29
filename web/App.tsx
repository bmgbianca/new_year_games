import { useEffect, useState } from "react";
import { io } from "socket.io-client";

/* Tela do esqueleto: só para provar, em celulares de verdade, a conexão ao vivo,
   a volta depois de bloquear a tela, a memória do navegador e o disco do servidor. */

function identificadorDoAparelho(): string {
  const guardado = localStorage.getItem("virada.esqueleto");
  if (guardado) return guardado;
  const novo = crypto.randomUUID();
  localStorage.setItem("virada.esqueleto", novo);
  return novo;
}

export function App() {
  const [conectado, setConectado] = useState(false);
  const [dados, setDados] = useState<{ conectados: number; ligacoes: number } | null>(null);
  const [aparelho] = useState(identificadorDoAparelho);

  useEffect(() => {
    const socket = io();
    socket.on("connect", () => setConectado(true));
    socket.on("disconnect", () => setConectado(false));
    socket.on("esqueleto", setDados);
    const aoVoltar = () => {
      if (document.visibilityState === "visible" && !socket.connected) socket.connect();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      document.removeEventListener("visibilitychange", aoVoltar);
      socket.close();
    };
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", fontSize: 20, padding: 24, lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 34 }}>Virada 2027</h1>
      <p>
        <strong>{conectado ? "Conectado" : "Reconectando…"}</strong>
      </p>
      <p>{dados ? `${dados.conectados} aparelhos conectados` : "Aguardando o servidor…"}</p>
      <p>{dados ? `Servidor ligado ${dados.ligacoes} vezes` : ""}</p>
      <p>Este aparelho: {aparelho.slice(0, 6)}</p>
    </main>
  );
}

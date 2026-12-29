import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import express from "express";
import { Server } from "socket.io";

export interface Ligado {
  url: string;
  fechar(): Promise<void>;
}

/** Soma um ao contador gravado na pasta de dados. É o que prova que o disco persiste. */
function contarLigacao(pastaDeDados: string): number {
  mkdirSync(pastaDeDados, { recursive: true });
  const arquivo = join(pastaDeDados, "ligacoes.txt");
  const anterior = existsSync(arquivo) ? Number.parseInt(readFileSync(arquivo, "utf8"), 10) || 0 : 0;
  writeFileSync(arquivo, String(anterior + 1));
  return anterior + 1;
}

export async function ligar(opcoes: { porta: number; pastaDeDados: string }): Promise<Ligado> {
  const ligacoes = contarLigacao(opcoes.pastaDeDados);

  const app = express();
  app.get("/saude", (_pedido, resposta) => {
    resposta.type("text/plain").send("ok");
  });
  const pastaWeb = resolve("dist");
  if (existsSync(pastaWeb)) app.use(express.static(pastaWeb));

  const http = createServer(app);
  const io = new Server(http);
  const difundir = () => io.emit("esqueleto", { conectados: io.of("/").sockets.size, ligacoes });
  io.on("connection", (socket) => {
    difundir();
    socket.on("disconnect", difundir);
  });

  await new Promise<void>((pronto) => http.listen(opcoes.porta, "0.0.0.0", pronto));
  const { port } = http.address() as AddressInfo;

  return {
    url: `http://localhost:${port}`,
    fechar: async () => {
      await io.close();
    },
  };
}

const executadoDireto = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  const porta = Number(process.env.PORT ?? 3000);
  const pastaDeDados = process.env.PASTA_DE_DADOS ?? "./dados";
  const ligado = await ligar({ porta, pastaDeDados });
  console.log(`Virada 2027 no ar em ${ligado.url}`);
}

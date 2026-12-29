import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io, type Socket } from "socket.io-client";
import { expect, test } from "vitest";
import { ligar } from "./index";

const pastaTemporaria = () => mkdtempSync(join(tmpdir(), "virada-"));

function proximo<T>(socket: Socket, evento: string, serve: (dados: T) => boolean = () => true): Promise<T> {
  return new Promise((resolver, rejeitar) => {
    const limite = setTimeout(() => rejeitar(new Error(`"${evento}" não chegou em 2s`)), 2000);
    socket.on(evento, (dados: T) => {
      if (!serve(dados)) return;
      clearTimeout(limite);
      resolver(dados);
    });
  });
}

test("saude responde ok e o socket conta os aparelhos conectados", async () => {
  const s = await ligar({ porta: 0, pastaDeDados: pastaTemporaria() });
  expect(await (await fetch(`${s.url}/saude`)).text()).toBe("ok");
  const a = io(s.url);
  const b = io(s.url);
  await expect(
    proximo<{ conectados: number; ligacoes: number }>(b, "esqueleto", (d) => d.conectados === 2),
  ).resolves.toMatchObject({ conectados: 2, ligacoes: 1 });
  a.close();
  b.close();
  await s.fechar();
});

test("cada vez que o servidor liga na mesma pasta, o contador de ligações sobe", async () => {
  const pasta = pastaTemporaria();
  await (await ligar({ porta: 0, pastaDeDados: pasta })).fechar();
  const s = await ligar({ porta: 0, pastaDeDados: pasta });
  const a = io(s.url);
  await expect(proximo<{ ligacoes: number }>(a, "esqueleto")).resolves.toMatchObject({ ligacoes: 2 });
  a.close();
  await s.fechar();
});

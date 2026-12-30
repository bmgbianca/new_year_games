import { afterEach, expect, test } from "vitest";
import { CHAVE, celular, subir, type Servidor } from "../servidor/apoio-de-teste";
import { novoStorage } from "./apoio-de-teste";
import { ligarFesta, type Festa, type Retrato } from "./conexao";
import type { Guardas } from "./memoria";

const festas: Festa[] = [];
const servidores: Servidor[] = [];
afterEach(async () => {
  for (const f of festas.splice(0)) f.fechar();
  for (const s of servidores.splice(0)) await s.fechar();
});

async function cenario(hash: string, guardas: Guardas = { local: novoStorage(), aba: novoStorage() }) {
  const s = await subir();
  servidores.push(s);
  const festa = ligarFesta({ guardas, endereco: { hash }, base: s.url });
  festas.push(festa);
  return { s, festa, guardas };
}

function quando(festa: Festa, serve: (r: Retrato) => boolean): Promise<Retrato> {
  return new Promise((resolver, rejeitar) => {
    if (serve(festa.retrato())) return resolver(festa.retrato());
    const limite = setTimeout(() => {
      parar();
      rejeitar(new Error(`não chegou em 2s; parou em ${JSON.stringify(festa.retrato().situacao)}`));
    }, 2000);
    const parar = festa.assinar(() => {
      if (!serve(festa.retrato())) return;
      clearTimeout(limite);
      parar();
      resolver(festa.retrato());
    });
  });
}

test("sem chave nenhuma fica em sem-chave e nem tenta conectar", async () => {
  const { festa } = await cenario("");
  expect(festa.retrato()).toMatchObject({ situacao: "sem-chave", estado: null, chave: null });
  expect(await festa.agir({ tipo: "confirmar" })).toEqual({ ok: false, motivo: "sem-conexao" });
});

test("com a chave certa conecta, recebe o estado e consegue agir", async () => {
  const { festa } = await cenario(`#k=${CHAVE}`);
  expect(festa.retrato().situacao).toBe("conectando");
  const r = await quando(festa, (x) => x.situacao === "ligada" && x.estado !== null);
  expect(r.chave).toBe(CHAVE);
  expect(r.estado!.voce).toBeNull();
  expect(await festa.agir({ tipo: "entrar", pessoa: "ana" })).toEqual({ ok: true });
  expect((await quando(festa, (x) => x.estado?.voce === "ana")).estado!.voce).toBe("ana");
});

test("chave errada no link: vai para sem-chave e esquece a chave ruim", async () => {
  const { festa, guardas } = await cenario("#k=errada");
  await quando(festa, (x) => x.situacao === "sem-chave");
  expect(festa.retrato().chave).toBeNull();
  expect(guardas.local.getItem("virada.chave")).toBeNull();
});

test("chave velha guardada no aparelho: mesma coisa, sem ficar tentando", async () => {
  const guardas: Guardas = { local: novoStorage(), aba: novoStorage() };
  guardas.local.setItem("virada.chave", "chave-do-ano-passado");
  const { festa } = await cenario("", guardas);
  await quando(festa, (x) => x.situacao === "sem-chave");
  expect(guardas.local.getItem("virada.chave")).toBeNull();
  await new Promise((r) => setTimeout(r, 300));
  expect(festa.retrato().situacao).toBe("sem-chave");
});

test("servidor cai: fica reconectando sem perder o estado nem a chave", async () => {
  const { s, festa, guardas } = await cenario(`#k=${CHAVE}`);
  await quando(festa, (x) => x.situacao === "ligada" && x.estado !== null);
  await s.fechar();
  const r = await quando(festa, (x) => x.situacao === "reconectando");
  expect(r.estado).not.toBeNull();
  expect(guardas.local.getItem("virada.chave")).toBe(CHAVE);
});

test("outro aparelho não toma o lugar: este continua sendo a pessoa", async () => {
  const { s, festa } = await cenario(`#k=${CHAVE}`);
  await quando(festa, (x) => x.situacao === "ligada");
  await festa.agir({ tipo: "entrar", pessoa: "ana" });
  const outro = celular(s.url, "outro-aparelho");
  expect(await outro.agir({ tipo: "entrar", pessoa: "ana" })).toEqual({ ok: false, motivo: "ocupado" });
  expect((await quando(festa, (x) => x.estado?.voce === "ana")).estado?.voce).toBe("ana");
  outro.fechar();
});

test("a festa recomeça e o lugar some: este recebe voce nulo", async () => {
  const { festa } = await cenario(`#k=${CHAVE}`);
  await quando(festa, (x) => x.situacao === "ligada");
  await festa.agir({ tipo: "entrar", pessoa: "ana" });
  await quando(festa, (x) => x.estado?.voce === "ana");
  await festa.agir({ tipo: "recomecar" });
  await quando(festa, (x) => x.estado?.voce === null && !x.estado.pessoas[0].entrou);
});

test("o pedido do cookie das fotos trava (Wi-Fi ruim): a conexão ao vivo liga mesmo assim", async () => {
  const s = await subir();
  servidores.push(s);
  let chamadas = 0;
  const travado = ((_url: unknown, init?: RequestInit) => {
    chamadas += 1;
    return new Promise<Response>((_resolver, rejeitar) => {
      init?.signal?.addEventListener("abort", () => rejeitar(new Error("abortado")));
    });
  }) as typeof fetch;
  const festa = ligarFesta({
    guardas: { local: novoStorage(), aba: novoStorage() },
    endereco: { hash: `#k=${CHAVE}` },
    base: s.url,
    buscar: travado,
    esperaDoPasse: 100,
  });
  festas.push(festa);
  await quando(festa, (x) => x.situacao === "ligada" && x.estado !== null);
  expect(chamadas).toBeGreaterThan(0);
});

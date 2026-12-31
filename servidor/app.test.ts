import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { CHAVE, pastaTemporaria, subir, type Servidor } from "./apoio-de-teste";

let s: Servidor;
let pastaFotos: string;
let pastaWeb: string;
let pastaQuiz: string;

beforeEach(async () => {
  const raiz = pastaTemporaria();
  pastaFotos = join(raiz, "fotos");
  pastaWeb = join(raiz, "web");
  mkdirSync(pastaFotos);
  mkdirSync(pastaWeb);
  writeFileSync(join(pastaFotos, "ana.jpg"), "foto-da-ana");
  writeFileSync(join(raiz, "segredo.txt"), "fora da pasta de fotos");
  writeFileSync(join(pastaWeb, "index.html"), "<title>Virada</title>");
  pastaQuiz = join(raiz, "quiz-imagens");
  mkdirSync(pastaQuiz);
  writeFileSync(join(pastaQuiz, "oscar.jpg"), "imagem-do-oscar");
  s = await subir({ pastaFotos, pastaWeb, pastaImagensDoQuiz: pastaQuiz });
});
afterEach(() => s.fechar());

const pegar = (caminho: string, cookie?: string) =>
  fetch(s.url + caminho, { headers: cookie ? { cookie } : {} });

async function cookieDaFesta(chave: string): Promise<{ status: number; cookie: string | null; cru: string | null }> {
  const r = await fetch(`${s.url}/api/chave`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chave }),
  });
  const cru = r.headers.get("set-cookie");
  return { status: r.status, cookie: cru ? cru.split(";")[0] : null, cru };
}

test("saude responde ok", async () => {
  const r = await pegar("/saude");
  expect(r.status).toBe(200);
  expect(await r.text()).toBe("ok");
});

test("foto sem cookie é recusada", async () => {
  expect((await pegar("/fotos/ana.jpg")).status).toBe(401);
});

test("chave errada em /api/chave é recusada e não ganha cookie", async () => {
  const r = await cookieDaFesta("errada");
  expect(r.status).toBe(401);
  expect(r.cookie).toBeNull();
});

test.each(["null", "[]", "{}", '{"chave":5}', "isso não é json"])("corpo estranho em /api/chave (%s) não passa", async (corpo) => {
  const r = await fetch(`${s.url}/api/chave`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: corpo,
  });
  expect([400, 401]).toContain(r.status);
  expect(r.headers.get("set-cookie")).toBeNull();
});

test("com a chave certa ganha um cookie httpOnly e a foto passa a ser entregue", async () => {
  const r = await cookieDaFesta(CHAVE);
  expect(r.status).toBe(204);
  expect(r.cru).toMatch(/^festa=/);
  expect(r.cru).toMatch(/HttpOnly/i);
  expect(r.cru).toMatch(/SameSite=Lax/i);
  expect(r.cru).not.toContain(CHAVE);
  const foto = await pegar("/fotos/ana.jpg", r.cookie!);
  expect(foto.status).toBe(200);
  expect(await foto.text()).toBe("foto-da-ana");
});

test("cookie inventado não abre as fotos", async () => {
  expect((await pegar("/fotos/ana.jpg", "festa=chute")).status).toBe(401);
});

test("nome de foto com '..' ou barra dá 404 e nunca entrega arquivo de fora da pasta", async () => {
  const { cookie } = await cookieDaFesta(CHAVE);
  for (const nome of ["..%2Fsegredo.txt", "%2e%2e%2fsegredo.txt", "a%2Fb.jpg", "..%5Csegredo.txt", "nao-existe.jpg"]) {
    const r = await pegar(`/fotos/${nome}`, cookie!);
    expect(r.status, nome).toBe(404);
    expect(await r.text(), nome).not.toContain("fora da pasta");
  }
});

test("toda resposta leva X-Robots-Tag: noindex e /robots.txt proíbe tudo", async () => {
  for (const caminho of ["/saude", "/", "/fotos/ana.jpg", "/robots.txt"]) {
    expect((await pegar(caminho)).headers.get("x-robots-tag"), caminho).toBe("noindex");
  }
  const robots = await (await pegar("/robots.txt")).text();
  expect(robots).toContain("User-agent: *");
  expect(robots).toContain("Disallow: /");
});

test("qualquer outro caminho entrega a página do app", async () => {
  for (const caminho of ["/", "/qualquer/coisa"]) {
    const r = await pegar(caminho);
    expect(r.status, caminho).toBe(200);
    expect(await r.text(), caminho).toContain("<title>Virada</title>");
  }
});

test("sem pasta web, a raiz responde 404 em vez de cair", async () => {
  const semWeb = await subir({ pastaFotos });
  expect((await fetch(`${semWeb.url}/`)).status).toBe(404);
  await semWeb.fechar();
});

test("a foto sai marcada como privada, para nenhum cache no caminho guardar um rosto e entregar sem cookie", async () => {
  const { cookie } = await cookieDaFesta(CHAVE);
  const foto = await pegar("/fotos/ana.jpg", cookie!);
  expect(foto.status).toBe(200);
  expect(foto.headers.get("cache-control")).toMatch(/private/);
  expect(foto.headers.get("cache-control")).not.toMatch(/public/);
  expect(foto.headers.get("vary")).toMatch(/cookie/i);
  expect((await pegar("/fotos/ana.jpg")).headers.get("cache-control")).toBe("no-store");
});

test("imagem do quiz: só com o cookie da festa, e só arquivo da pasta", async () => {
  expect((await pegar("/quiz-imagens/oscar.jpg")).status).toBe(401);
  const { cookie } = await cookieDaFesta(CHAVE);
  const imagem = await pegar("/quiz-imagens/oscar.jpg", cookie!);
  expect(imagem.status).toBe(200);
  expect(await imagem.text()).toBe("imagem-do-oscar");
  expect(imagem.headers.get("cache-control")).toMatch(/private/);
  expect((await pegar("/quiz-imagens/nao-existe.jpg", cookie!)).status).toBe(404);
  expect((await pegar("/quiz-imagens/..%2Fsegredo.txt", cookie!)).status).toBe(404);
  // uma foto de rosto não sai pela porta das imagens do quiz
  expect((await pegar("/quiz-imagens/ana.jpg", cookie!)).status).toBe(404);
});

test("o endereço do notebook na rede só é dito a quem tem o cookie da festa", async () => {
  expect((await pegar("/api/ip-da-rede")).status).toBe(401);
  expect((await pegar("/api/ip-da-rede", "festa=chute")).status).toBe(401);
  const { cookie } = await cookieDaFesta(CHAVE);
  const r = await pegar("/api/ip-da-rede", cookie!);
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(await r.json()).toEqual({ ip: "192.168.7.7" });
});

test("sem rede, o endereço vem vazio", async () => {
  await s.fechar();
  s = await subir({ pastaFotos, pastaWeb, pastaImagensDoQuiz: pastaQuiz, ipDaRede: () => null });
  const { cookie } = await cookieDaFesta(CHAVE);
  expect(await (await pegar("/api/ip-da-rede", cookie!)).json()).toEqual({ ip: null });
});

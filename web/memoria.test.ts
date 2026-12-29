import { beforeEach, expect, test } from "vitest";
import { novoStorage } from "./apoio-de-teste";
import { esquecerChave, lerChave, sessaoDoAparelho, type Guardas } from "./memoria";

let g: Guardas;
beforeEach(() => {
  g = { local: novoStorage(), aba: novoStorage() };
});

test("chave vem do link e fica guardada", () => {
  expect(lerChave({ hash: "#k=abc" }, g)).toBe("abc");
  expect(lerChave({ hash: "" }, g)).toBe("abc");
});

test("sem link e sem nada guardado", () => expect(lerChave({ hash: "" }, g)).toBeNull());

test("k vazio no link não vale como chave", () => {
  expect(lerChave({ hash: "#k=" }, g)).toBeNull();
  lerChave({ hash: "#k=abc" }, g);
  expect(lerChave({ hash: "#k=" }, g)).toBe("abc");
});

test("um link novo troca a chave guardada", () => {
  lerChave({ hash: "#k=velha" }, g);
  expect(lerChave({ hash: "#k=nova" }, g)).toBe("nova");
  expect(lerChave({ hash: "" }, g)).toBe("nova");
});

test("chave com caracteres especiais no link é lida inteira", () =>
  expect(lerChave({ hash: "#k=a%2Bb%3Dc" }, g)).toBe("a+b=c"));

test("esquecer apaga a chave", () => {
  lerChave({ hash: "#k=abc" }, g);
  esquecerChave(g);
  expect(lerChave({ hash: "" }, g)).toBeNull();
});

test("a sessão é criada uma vez e se repete", () => {
  const s = sessaoDoAparelho(g);
  expect(s.length).toBeGreaterThanOrEqual(8);
  expect(s.length).toBeLessThanOrEqual(64);
  expect(sessaoDoAparelho(g)).toBe(s);
});

test("esquecer a chave não troca a sessão do aparelho", () => {
  lerChave({ hash: "#k=abc" }, g);
  const s = sessaoDoAparelho(g);
  esquecerChave(g);
  expect(sessaoDoAparelho(g)).toBe(s);
});

test("s= no link separa aparelhos simulados e sobrevive ao recarregar a aba", () => {
  lerChave({ hash: "#k=abc&s=2" }, g);
  const s2 = sessaoDoAparelho(g);
  expect(s2).not.toBe(sessaoDoAparelho({ local: g.local, aba: novoStorage() }));
  expect(lerChave({ hash: "" }, g)).toBe("abc");
  expect(sessaoDoAparelho(g)).toBe(s2);
});

test("s= com caracteres estranhos é ignorado", () => {
  lerChave({ hash: "#k=abc&s=../x y" }, g);
  expect(g.aba.getItem("virada.aparelho")).toBeNull();
  expect(lerChave({ hash: "" }, g)).toBe("abc");
});

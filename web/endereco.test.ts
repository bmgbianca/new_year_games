import { expect, test } from "vitest";
import { ehEstaMaquina, enderecoDoQr } from "./endereco";

const lugar = (protocol: string, hostname: string, port: string) => ({ protocol, hostname, port });

test("aberto em localhost, o QR code aponta para o IP do notebook na rede, na mesma porta", () => {
  expect(enderecoDoQr(lugar("http:", "localhost", "5173"), "192.168.68.58", "dev")).toBe("http://192.168.68.58:5173/#k=dev");
  expect(enderecoDoQr(lugar("http:", "127.0.0.1", "3000"), "192.168.68.58", "dev")).toBe("http://192.168.68.58:3000/#k=dev");
  expect(enderecoDoQr(lugar("http:", "[::1]", "5173"), "10.0.0.5", "dev")).toBe("http://10.0.0.5:5173/#k=dev");
  expect(enderecoDoQr(lugar("http:", "localhost", ""), "10.0.0.5", "dev")).toBe("http://10.0.0.5/#k=dev");
});

test("sem saber o IP, fica o endereço em que a página está aberta", () => {
  expect(enderecoDoQr(lugar("http:", "localhost", "5173"), null, "dev")).toBe("http://localhost:5173/#k=dev");
});

test("aberto por outro endereço (o IP, ou o site publicado), o QR code repete esse endereço", () => {
  expect(enderecoDoQr(lugar("http:", "192.168.68.58", "5173"), "192.168.68.99", "dev")).toBe("http://192.168.68.58:5173/#k=dev");
  expect(enderecoDoQr(lugar("https:", "viradapp.onrender.com", ""), "10.1.2.3", "dev")).toBe("https://viradapp.onrender.com/#k=dev");
});

test("a chave vai protegida no endereço", () =>
  expect(enderecoDoQr(lugar("https:", "exemplo.com", ""), null, "a b&c")).toBe("https://exemplo.com/#k=a%20b%26c"));

test("esta máquina: localhost e os endereços que só valem nela", () => {
  for (const nome of ["localhost", "127.0.0.1", "[::1]", "app.localhost"]) expect(ehEstaMaquina(nome)).toBe(true);
  for (const nome of ["192.168.68.58", "viradapp.onrender.com", "localhost.exemplo.com"]) expect(ehEstaMaquina(nome)).toBe(false);
});

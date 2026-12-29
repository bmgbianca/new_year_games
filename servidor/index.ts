import { createServer } from "node:http";
import { join } from "node:path";
import { lerAmbiente, type Ambiente } from "./ambiente";
import { criarApp } from "./app";
import { conferirParticipantes, PARTICIPANTES } from "./participantes";
import { ligarRede } from "./rede";

let ambiente: Ambiente;
try {
  ambiente = lerAmbiente(process.env);
} catch (erro) {
  console.error((erro as Error).message);
  process.exit(1);
}

const problemas = conferirParticipantes(PARTICIPANTES, "fotos");
if (problemas.length > 0) {
  console.error(["A lista de participantes tem problemas:", ...problemas].join("\n- "));
  process.exit(1);
}

const app = criarApp({
  chave: ambiente.chave,
  pastaFotos: "fotos",
  pastaWeb: "dist",
  producao: ambiente.producao,
});
const http = createServer(app);
ligarRede(http, {
  chave: ambiente.chave,
  participantes: PARTICIPANTES,
  arquivo: join(ambiente.pastaDeDados, "festa.json"),
});
http.listen(ambiente.porta, "0.0.0.0", () => {
  console.log(`Virada 2027 no ar na porta ${ambiente.porta}`);
});

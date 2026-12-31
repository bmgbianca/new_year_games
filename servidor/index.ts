import { createServer } from "node:http";
import { join } from "node:path";
import { lerAmbiente, type Ambiente } from "./ambiente";
import { networkInterfaces } from "node:os";
import { criarApp } from "./app";
import { ipDaRede } from "./ip-da-rede";
import { conferirParticipantes, PARTICIPANTES } from "./participantes";
import { carregarPerguntas } from "./quiz/perguntas";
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
  pastaImagensDoQuiz: join("quiz", "imagens"),
  pastaWeb: "dist",
  producao: ambiente.producao,
  // Lido a cada pedido: o IP muda quando o notebook troca de wifi.
  ipDaRede: () => ipDaRede(networkInterfaces()),
});
const http = createServer(app);
ligarRede(http, {
  chave: ambiente.chave,
  participantes: PARTICIPANTES,
  arquivo: join(ambiente.pastaDeDados, "festa.json"),
  perguntas: () => {
    const { perguntas, problemas } = carregarPerguntas(join("quiz", "quiz.json"));
    for (const problema of problemas) console.warn(`quiz.json: ${problema}`);
    return perguntas;
  },
});
http.listen(ambiente.porta, "0.0.0.0", () => {
  console.log(`Viradapp no ar na porta ${ambiente.porta}`);
});

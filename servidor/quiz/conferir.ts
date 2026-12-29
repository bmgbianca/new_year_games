import type { Pergunta } from "./perguntas";

/* Decide se uma resposta está certa. Quem digita no celular erra tecla e esquece acento: isso não tira ponto. */

/** Tira acento, maiúscula, pontuação e espaço sobrando: "  Após a OUTRA! " vira "apos a outra". */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const semArtigo = (texto: string): string => texto.replace(/^(o|a|os|as|um|uma|uns|umas) (?=.)/, "");

/** Quantas teclas separam um texto do outro (trocar, faltar ou sobrar uma letra conta 1). */
function distancia(a: string, b: string): number {
  let anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const linha = [i];
    for (let j = 1; j <= b.length; j++) {
      const troca = (anterior[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1);
      linha.push(Math.min(troca, (anterior[j] as number) + 1, (linha[j - 1] as number) + 1));
    }
    anterior = linha;
  }
  return anterior[b.length] as number;
}

function digitadaConfere(certa: string, dada: string): boolean {
  const esperado = semArtigo(normalizar(certa));
  const recebido = semArtigo(normalizar(dada));
  if (recebido === "") return false;
  if (esperado === recebido) return true;
  // Número errado é resposta errada ("2025" não é "2026"); palavra curta também não tem margem.
  if (/\d/.test(esperado)) return false;
  const margem = esperado.length >= 10 ? 2 : esperado.length >= 5 ? 1 : 0;
  return margem > 0 && distancia(esperado, recebido) <= margem;
}

export function acertou(pergunta: Pergunta, resposta: string): boolean {
  if (pergunta.tipo === "texto") return pergunta.respostas.some((certa) => digitadaConfere(certa, resposta));
  return pergunta.respostas.includes(resposta);
}

import { readFileSync } from "node:fs";
import { MESES, type TipoDePergunta } from "../../compartilhado/quiz";
import { NOME_DE_FOTO } from "../nome-de-foto";
import { normalizar } from "./conferir";

/* As perguntas do quiz, lidas de quiz/quiz.json (o arquivo que a Bianca escreve):
   { "quiz": [ { "type", "question", "answer", "image", "options" } ] }
   Moram só no servidor: a resposta nunca vai para o celular antes da hora. */

export interface Pergunta {
  tipo: TipoDePergunta;
  texto: string;
  /** Endereço pronto para a tela: "/quiz-imagens/arquivo.jpg" ou um link da internet. */
  imagem: string | null;
  opcoes: string[] | null;
  /** As respostas certas. Mês: o número, de "1" a "12". Opções: o texto da opção. Digitada: uma ou mais formas. */
  respostas: string[];
}

const TIPOS: Record<string, TipoDePergunta> = {
  month: "mes",
  "typed answer": "texto",
  "multiple choice": "opcoes",
};

const textos = (valor: unknown): string[] =>
  (Array.isArray(valor) ? valor : [valor])
    .filter((v): v is string | number => typeof v === "string" || typeof v === "number")
    .map((v) => String(v).trim())
    .filter((v) => v !== "");

function lerMes(resposta: string): string | null {
  const numero = /^\d{1,2}$/.test(resposta) ? Number(resposta) : MESES.findIndex((m) => normalizar(m) === normalizar(resposta)) + 1;
  return numero >= 1 && numero <= 12 ? String(numero) : null;
}

function lerImagem(valor: unknown): { imagem: string | null; problema: string | null } {
  if (valor === undefined || valor === null || valor === "") return { imagem: null, problema: null };
  if (typeof valor === "string" && /^https?:\/\/\S+$/.test(valor.trim())) return { imagem: valor.trim(), problema: null };
  // Vale só o nome do arquivo; o caminho da pasta na frente ("quiz/imagens/copa.webp") é aceito e ignorado.
  const arquivo = typeof valor === "string" ? valor.trim().replace(/^(\.\/|\/)?(quiz\/)?(imagens\/)?/, "") : "";
  if (NOME_DE_FOTO.test(arquivo)) return { imagem: `/quiz-imagens/${arquivo}`, problema: null };
  return {
    imagem: null,
    problema: 'a imagem precisa ser um link (https://…) ou o nome de um arquivo da pasta quiz/imagens, como "oscar.jpg"',
  };
}

/** Confere o conteúdo do arquivo. O que não serve fica de fora, com o motivo em `problemas`. */
export function lerPerguntas(dados: unknown): { perguntas: Pergunta[]; problemas: string[] } {
  const lista = typeof dados === "object" && dados !== null ? (dados as Record<string, unknown>).quiz : undefined;
  if (!Array.isArray(lista)) return { perguntas: [], problemas: ['O arquivo precisa ser { "quiz": [ … ] }.'] };

  const perguntas: Pergunta[] = [];
  const problemas: string[] = [];
  lista.forEach((bruto: unknown, i) => {
    const fora = (motivo: string) => problemas.push(`Pergunta ${i + 1}: ${motivo}.`);
    if (typeof bruto !== "object" || bruto === null) return fora("não é um objeto");
    const item = bruto as Record<string, unknown>;
    const tipo = typeof item.type === "string" ? TIPOS[item.type.trim().toLowerCase()] : undefined;
    if (tipo === undefined) return fora('o "type" precisa ser "month", "typed answer" ou "multiple choice"');
    const texto = typeof item.question === "string" ? item.question.trim() : "";
    if (texto === "") return fora('falta a "question"');
    let respostas = textos(item.answer);
    if (respostas.length === 0) return fora('falta a "answer"');

    let opcoes: string[] | null = null;
    if (tipo === "mes") {
      const mes = lerMes(respostas[0] as string);
      if (mes === null) return fora(`"${respostas[0]}" não é um mês`);
      respostas = [mes];
    }
    if (tipo === "opcoes") {
      opcoes = textos(item.options);
      if (opcoes.length < 2) return fora('faltam as "options" (pelo menos duas)');
      const certa = opcoes.find((o) => normalizar(o) === normalizar(respostas[0] as string));
      if (certa === undefined) return fora(`a resposta "${respostas[0]}" não está entre as opções`);
      respostas = [certa];
    }

    const { imagem, problema } = lerImagem(item.image);
    if (problema !== null) fora(`${problema} (a pergunta entra sem imagem)`);
    perguntas.push({ tipo, texto, imagem, opcoes, respostas });
  });
  return { perguntas, problemas };
}

/** Lê o arquivo do disco. Nunca lança: arquivo ausente ou quebrado vira "nenhuma pergunta", com o motivo. */
export function carregarPerguntas(arquivo: string): { perguntas: Pergunta[]; problemas: string[] } {
  let dados: unknown;
  try {
    dados = JSON.parse(readFileSync(arquivo, "utf8"));
  } catch (erro) {
    return { perguntas: [], problemas: [`Não consegui ler ${arquivo}: ${(erro as Error).message}`] };
  }
  return lerPerguntas(dados);
}

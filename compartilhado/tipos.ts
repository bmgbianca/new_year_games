import type { AmuletoId, CorId } from "./catalogo";
import type { QuizPublico } from "./quiz";
import type { ResolucoesPublico } from "./resolucoes";

export type { AmuletoId, CorId };

/** Uma das sete pessoas da festa. A lista mora só no servidor. */
/** O artigo que acompanha o nome na tela: "Sou a Denise!", "Sou o Lucas!". Quem informa é quem organiza. */
export type Artigo = "a" | "o";

export interface Participante {
  id: string;
  nome: string;
  artigo: Artigo;
  foto: string | null;
  conduz: boolean;
}

export type Fase = "sala" | "hub";

export type Acao =
  | { tipo: "entrar"; pessoa: string; assumir?: boolean }
  | { tipo: "escolherAmuleto"; amuleto: AmuletoId }
  | { tipo: "escolherCor"; cor: CorId }
  | { tipo: "confirmar" }
  | { tipo: "desfazer" }
  | { tipo: "abrirHub" }
  | { tipo: "fecharHub" }
  | { tipo: "recomecar" }
  /** O quiz (Retrospectiva 2026). Começar, mostrar a resposta, avançar e encerrar são de quem conduz. */
  | { tipo: "quizComecar" }
  | { tipo: "quizResponder"; resposta: string }
  | { tipo: "quizRevelar" }
  | { tipo: "quizAvancar" }
  | { tipo: "quizEncerrar" }
  /** Quem conduz conta como certa (ou volta atrás) uma resposta digitada que o app recusou. */
  | { tipo: "quizValidar"; pessoa: string; vale: boolean }
  /** "De quem é a resolução?". Começar, distribuir, revelar, avançar e encerrar são de quem conduz. */
  | { tipo: "resolucoesComecar" }
  | { tipo: "resolucoesEscrever"; textos: string[] }
  | { tipo: "resolucoesDistribuir" }
  /** Um palpite (id de pessoa) para cada resolução recebida (número da carta). */
  | { tipo: "resolucoesPalpitar"; palpites: Record<string, string> }
  | { tipo: "resolucoesRevelar" }
  | { tipo: "resolucoesAvancar" }
  | { tipo: "resolucoesEncerrar" };

export type Motivo =
  | "acao-invalida"
  | "pessoa-desconhecida"
  | "ocupado"
  | "sem-lugar"
  | "amuleto-ocupado"
  | "avatar-incompleto"
  | "hub-aberto"
  | "so-quem-conduz"
  /** O arquivo de perguntas está vazio, ausente ou sem nenhuma pergunta válida. */
  | "sem-perguntas"
  /** Não há partida, ou ela não está na etapa que a ação pede. */
  | "quiz-fechado"
  /** A brincadeira das resoluções não está aberta, ou não está na etapa que a ação pede. */
  | "resolucoes-fechadas"
  /** Menos de duas pessoas escreveram: não há como distribuir. */
  | "faltam-autores"
  /** Só o celular produz este: a ação nem chegou ao servidor. */
  | "sem-conexao";

export type Resposta = { ok: true } | { ok: false; motivo: Motivo };

export interface PessoaPublica {
  id: string;
  nome: string;
  artigo: Artigo;
  foto: string | null;
  conduz: boolean;
  entrou: boolean;
  amuleto: AmuletoId | null;
  cor: CorId | null;
  pronta: boolean;
  ausente: boolean;
}

/** O que cada celular recebe: o estado da festa visto por aquele aparelho. */
export interface EstadoPublico {
  fase: Fase;
  pessoas: PessoaPublica[];
  voce: string | null;
  /** A partida do quiz em andamento, ou null. */
  quiz: QuizPublico | null;
  /** "De quem é a resolução?" em andamento, ou null. */
  resolucoes: ResolucoesPublico | null;
}

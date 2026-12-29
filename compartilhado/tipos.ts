import type { AmuletoId, CorId } from "./catalogo";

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
  | { tipo: "recomecar" };

export type Motivo =
  | "acao-invalida"
  | "pessoa-desconhecida"
  | "ocupado"
  | "sem-lugar"
  | "amuleto-ocupado"
  | "avatar-incompleto"
  | "hub-aberto"
  | "so-quem-conduz"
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
}

import type { EstadoPublico } from "../compartilhado/tipos";
import type { Situacao } from "./conexao";

export type Tela = "sem-chave" | "carregando" | "quem" | "amuleto" | "cor" | "sala" | "hub" | "quiz" | "resolucoes" | "leilao";

/** O pouco que só este celular sabe: em que passo da escolha está e se voltou para trocar o avatar. */
export interface Local {
  passo: "amuleto" | "cor";
  editando: boolean;
}

/** Decide a tela a partir do estado do servidor. O celular nunca escolhe a tela por conta própria. */
export function telaAtual(situacao: Situacao, estado: EstadoPublico | null, local: Local): Tela {
  if (situacao === "sem-chave") return "sem-chave";
  if (estado === null) return "carregando";
  const eu = estado.pessoas.find((p) => p.id === estado.voce);
  if (eu === undefined) return "quem";
  if (!eu.pronta) return local.passo;
  if (estado.fase === "hub") {
    if (estado.quiz !== null) return "quiz";
    if (estado.resolucoes !== null) return "resolucoes";
    return estado.leilao === null ? "hub" : "leilao";
  }
  return local.editando ? local.passo : "sala";
}

/** Ao abrir (ou recarregar) o app: quem já tinha amuleto e ainda não confirmou volta direto para a cor. */
export function localInicial(estado: EstadoPublico): Local {
  const eu = estado.pessoas.find((p) => p.id === estado.voce);
  const naCor = eu !== undefined && !eu.pronta && eu.amuleto !== null;
  return { passo: naCor ? "cor" : "amuleto", editando: false };
}

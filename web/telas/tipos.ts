import type { Acao, EstadoPublico, PessoaPublica, Resposta } from "../../compartilhado/tipos";
import type { Local } from "../tela";

/** O que toda tela recebe. */
export interface PropsDeTela {
  estado: EstadoPublico;
  agir(acao: Acao): Promise<Resposta>;
  local: Local;
  mudarLocal(parte: Partial<Local>): void;
}

export function euNaFesta(estado: EstadoPublico): PessoaPublica | undefined {
  return estado.pessoas.find((p) => p.id === estado.voce);
}

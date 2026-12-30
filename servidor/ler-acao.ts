import { ehAmuleto, ehCor } from "../compartilhado/catalogo";
import { TAMANHO_DA_RESPOSTA } from "../compartilhado/quiz";
import type { Acao } from "../compartilhado/tipos";

/** Confere dados vindos de um celular. Devolve uma Acao limpa, ou null para qualquer outra coisa. */
export function lerAcao(dados: unknown): Acao | null {
  if (typeof dados !== "object" || dados === null || Array.isArray(dados)) return null;
  const d = dados as Record<string, unknown>;
  switch (d.tipo) {
    case "entrar": {
      if (typeof d.pessoa !== "string" || d.pessoa.length === 0 || d.pessoa.length > 64) return null;
      if (d.assumir !== undefined && typeof d.assumir !== "boolean") return null;
      return d.assumir === true
        ? { tipo: "entrar", pessoa: d.pessoa, assumir: true }
        : { tipo: "entrar", pessoa: d.pessoa };
    }
    case "escolherAmuleto":
      return ehAmuleto(d.amuleto) ? { tipo: "escolherAmuleto", amuleto: d.amuleto } : null;
    case "escolherCor":
      return ehCor(d.cor) ? { tipo: "escolherCor", cor: d.cor } : null;
    case "confirmar":
    case "desfazer":
    case "abrirHub":
    case "fecharHub":
    case "recomecar":
    case "quizComecar":
    case "quizRevelar":
    case "quizAvancar":
    case "quizEncerrar":
      return { tipo: d.tipo };
    case "quizResponder": {
      if (typeof d.resposta !== "string") return null;
      const resposta = d.resposta.trim();
      if (resposta === "" || resposta.length > TAMANHO_DA_RESPOSTA) return null;
      return { tipo: "quizResponder", resposta };
    }
    case "quizValidar": {
      if (typeof d.pessoa !== "string" || d.pessoa.length === 0 || d.pessoa.length > 64) return null;
      if (typeof d.vale !== "boolean") return null;
      return { tipo: "quizValidar", pessoa: d.pessoa, vale: d.vale };
    }
    default:
      return null;
  }
}

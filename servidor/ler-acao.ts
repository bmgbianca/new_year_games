import { ehAmuleto, ehCor } from "../compartilhado/catalogo";
import { TAMANHO_DA_RESPOSTA } from "../compartilhado/quiz";
import { TAMANHO_DA_PALAVRA, TAMANHO_DA_RESOLUCAO } from "../compartilhado/resolucoes";
import { BRINCADEIRAS, type Acao, type Brincadeira } from "../compartilhado/tipos";

/** Uma lista curta de frases, cada uma dentro do tamanho. */
function frases(bruto: unknown): string[] | null {
  if (!Array.isArray(bruto) || bruto.length > 10) return null;
  const limpas: string[] = [];
  for (const t of bruto as unknown[]) {
    if (typeof t !== "string" || t.trim().length > TAMANHO_DA_RESOLUCAO) return null;
    limpas.push(t.trim());
  }
  return limpas;
}

/** Confere dados vindos de um celular. Devolve uma Acao limpa, ou null para qualquer outra coisa. */
export function lerAcao(dados: unknown): Acao | null {
  if (typeof dados !== "object" || dados === null || Array.isArray(dados)) return null;
  const d = dados as Record<string, unknown>;
  switch (d.tipo) {
    case "entrar": {
      if (typeof d.pessoa !== "string" || d.pessoa.length === 0 || d.pessoa.length > 64) return null;
      return { tipo: "entrar", pessoa: d.pessoa };
    }
    case "entendi":
      return BRINCADEIRAS.includes(d.brincadeira as Brincadeira)
        ? { tipo: "entendi", brincadeira: d.brincadeira as Brincadeira }
        : null;
    case "liberarLugar":
      return typeof d.pessoa === "string" && d.pessoa.length > 0 && d.pessoa.length <= 64
        ? { tipo: "liberarLugar", pessoa: d.pessoa }
        : null;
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
    case "resolucoesComecar":
    case "resolucoesLiberar":
    case "resolucoesAvancar":
    case "resolucoesEncerrar":
    case "leilaoComecar":
    case "leilaoRevelar":
    case "leilaoAvancar":
    case "leilaoEncerrar":
      return { tipo: d.tipo };
    case "leilaoLance":
      // Aqui só a forma; se cabe no saldo, quem confere são as regras do jogo.
      return typeof d.valor === "number" && Number.isInteger(d.valor) && d.valor >= 0 && d.valor <= 1_000_000
        ? { tipo: "leilaoLance", valor: d.valor }
        : null;
    case "resolucoesEscrever": {
      // Aqui só a forma; quantas são, se têm texto e se a palavra é uma só, quem confere são as regras do jogo.
      const resolucoes = frases(d.resolucoes);
      const desejos = frases(d.desejos);
      if (resolucoes === null || desejos === null || typeof d.palavra !== "string") return null;
      const palavra = d.palavra.trim();
      if (palavra.length > TAMANHO_DA_PALAVRA) return null;
      return { tipo: "resolucoesEscrever", resolucoes, desejos, palavra };
    }
    case "resolucoesVotar":
      return typeof d.em === "string" && d.em.length > 0 && d.em.length <= 64 ? { tipo: "resolucoesVotar", em: d.em } : null;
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

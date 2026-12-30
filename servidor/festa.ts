import type { Acao, AmuletoId, CorId, EstadoPublico, Fase, Motivo, Participante } from "../compartilhado/tipos";
import { TEMPO_POR_PERGUNTA_MS } from "../compartilhado/quiz";
import {
  avancar,
  comPrazo,
  novaPartida,
  responder,
  respostaValida,
  revelar,
  tempoEsgotado,
  todosResponderam,
  validar,
  visaoDoQuiz,
  type EstadoQuiz,
} from "./quiz/partida";
import type { Pergunta } from "./quiz/perguntas";
import {
  avancar as avancarResolucoes,
  distribuir,
  escrever,
  novoJogo,
  palpitar,
  revelarSemEsperar,
  visaoDasResolucoes,
  type EstadoResolucoes,
} from "./resolucoes/jogo";

/* As regras da festa, sem rede e sem disco: entra um estado e uma ação, sai o novo estado. */

export interface Lugar {
  sessao: string;
  amuleto: AmuletoId | null;
  cor: CorId | null;
  pronta: boolean;
}

export interface EstadoFesta {
  fase: Fase;
  /** Chave: id da pessoa. Só quem já entrou tem lugar. */
  lugares: Record<string, Lugar>;
  /** A partida do quiz em andamento (só com as brincadeiras abertas), ou null. */
  quiz: EstadoQuiz | null;
  /** "De quem é a resolução?" em andamento (só com as brincadeiras abertas), ou null. */
  resolucoes: EstadoResolucoes | null;
}

export type Resultado = { ok: true; estado: EstadoFesta } | { ok: false; motivo: Motivo };

export function estadoInicial(): EstadoFesta {
  return { fase: "sala", lugares: {}, quiz: null, resolucoes: null };
}

export function pessoaDaSessao(estado: EstadoFesta, sessao: string): string | null {
  for (const [pessoa, lugar] of Object.entries(estado.lugares)) {
    if (lugar.sessao === sessao) return pessoa;
  }
  return null;
}

const falha = (motivo: Motivo): Resultado => ({ ok: false, motivo });
const certo = (estado: EstadoFesta): Resultado => ({ ok: true, estado });

function semLugar(lugares: Record<string, Lugar>, pessoa: string | null): Record<string, Lugar> {
  const copia = { ...lugares };
  if (pessoa !== null) delete copia[pessoa];
  return copia;
}

export function aplicar(
  estado: EstadoFesta,
  sessao: string,
  acao: Acao,
  participantes: Participante[],
  extras: {
    /** Só para "quizComecar": as perguntas do arquivo, já embaralhadas por quem chama. */
    sorteadas?: Pergunta[];
    /** O relógio de quem chama (ms). */
    agora?: number;
    /** Quanto tempo cada pergunta do quiz fica aberta. */
    tempoMs?: number;
    /** O sorteio de quem chama (para distribuir as resoluções). */
    aleatorio?: () => number;
  } = {},
): Resultado {
  const { sorteadas = [], agora = Date.now(), tempoMs = TEMPO_POR_PERGUNTA_MS, aleatorio = Math.random } = extras;
  const eu = pessoaDaSessao(estado, sessao);
  const meu = eu === null ? null : estado.lugares[eu];
  // Com o hub aberto, quem já está pronta não mexe mais no avatar nem sai.
  const travado = meu !== null && meu.pronta && estado.fase === "hub";
  const comMeuLugar = (novo: Lugar): Resultado =>
    certo({ ...estado, lugares: { ...estado.lugares, [eu as string]: novo } });

  switch (acao.tipo) {
    case "entrar": {
      if (!participantes.some((p) => p.id === acao.pessoa)) return falha("pessoa-desconhecida");
      if (eu === acao.pessoa) return certo(estado);
      if (travado) return falha("hub-aberto");
      const ocupante = estado.lugares[acao.pessoa];
      if (ocupante !== undefined && acao.assumir !== true) return falha("ocupado");
      const novo: Lugar = ocupante
        ? { ...ocupante, sessao }
        : { sessao, amuleto: null, cor: null, pronta: false };
      return certo({ ...estado, lugares: { ...semLugar(estado.lugares, eu), [acao.pessoa]: novo } });
    }

    case "escolherAmuleto": {
      if (meu === null) return falha("sem-lugar");
      if (travado) return falha("hub-aberto");
      const deOutro = Object.entries(estado.lugares).some(
        ([pessoa, lugar]) => pessoa !== eu && lugar.amuleto === acao.amuleto,
      );
      if (deOutro) return falha("amuleto-ocupado");
      return comMeuLugar({ ...meu, amuleto: acao.amuleto });
    }

    case "escolherCor": {
      if (meu === null) return falha("sem-lugar");
      if (travado) return falha("hub-aberto");
      return comMeuLugar({ ...meu, cor: acao.cor });
    }

    case "confirmar": {
      if (meu === null) return falha("sem-lugar");
      if (meu.amuleto === null || meu.cor === null) return falha("avatar-incompleto");
      return comMeuLugar({ ...meu, pronta: true });
    }

    case "desfazer": {
      // Sair vale sempre, até com as brincadeiras abertas: ninguém fica preso a um lugar.
      if (meu === null) return falha("sem-lugar");
      return certo({ ...estado, lugares: semLugar(estado.lugares, eu) });
    }

    case "abrirHub":
    case "fecharHub":
    case "recomecar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      if (acao.tipo === "recomecar") return certo(estadoInicial());
      // Voltar todos para a sala encerra a partida que estiver aberta.
      if (acao.tipo === "fecharHub") return certo({ ...estado, fase: "sala", quiz: null, resolucoes: null });
      return certo({ ...estado, fase: "hub" });
    }

    case "quizResponder": {
      if (meu === null) return falha("sem-lugar");
      if (!meu.pronta) return falha("avatar-incompleto");
      if (estado.quiz === null || estado.quiz.etapa !== "pergunta") return falha("quiz-fechado");
      if (tempoEsgotado(estado.quiz, agora)) return falha("quiz-fechado");
      const pergunta = estado.quiz.perguntas[estado.quiz.rodada];
      if (pergunta === undefined || !respostaValida(pergunta, acao.resposta)) return falha("acao-invalida");
      let quiz = responder(estado.quiz, eu as string, acao.resposta);
      if (quiz === null) return falha("quiz-fechado");
      // Quando todo mundo que está pronto já respondeu, a resposta certa aparece sozinha.
      const jogando = Object.keys(estado.lugares).filter((p) => estado.lugares[p]?.pronta);
      if (todosResponderam(quiz, jogando)) quiz = revelar(quiz) ?? quiz;
      return certo({ ...estado, quiz });
    }

    case "quizComecar":
    case "quizRevelar":
    case "quizAvancar":
    case "quizEncerrar":
    case "quizValidar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      if (acao.tipo === "quizComecar") {
        if (estado.fase !== "hub") return falha("quiz-fechado");
        // Uma brincadeira de cada vez.
        if (estado.resolucoes !== null) return falha("quiz-fechado");
        if (estado.quiz !== null && estado.quiz.etapa !== "fim") return falha("quiz-fechado");
        const nova = novaPartida(sorteadas);
        return nova === null ? falha("sem-perguntas") : certo({ ...estado, quiz: comPrazo(nova, agora, tempoMs) });
      }
      if (estado.quiz === null) return falha("quiz-fechado");
      if (acao.tipo === "quizEncerrar") return certo({ ...estado, quiz: null });
      if (acao.tipo === "quizValidar") {
        const validado = validar(estado.quiz, acao.pessoa, acao.vale);
        return validado === null ? falha("quiz-fechado") : certo({ ...estado, quiz: validado });
      }
      const quiz = acao.tipo === "quizRevelar" ? revelar(estado.quiz) : avancar(estado.quiz);
      return quiz === null ? falha("quiz-fechado") : certo({ ...estado, quiz: comPrazo(quiz, agora, tempoMs) });
    }

    case "resolucoesEscrever":
    case "resolucoesPalpitar": {
      if (meu === null) return falha("sem-lugar");
      if (!meu.pronta) return falha("avatar-incompleto");
      if (estado.resolucoes === null) return falha("resolucoes-fechadas");
      const etapa = acao.tipo === "resolucoesEscrever" ? "escrever" : "adivinhar";
      if (estado.resolucoes.etapa !== etapa) return falha("resolucoes-fechadas");
      const jogo =
        acao.tipo === "resolucoesEscrever"
          ? escrever(estado.resolucoes, eu as string, acao.textos)
          : palpitar(estado.resolucoes, eu as string, acao.palpites);
      return jogo === null ? falha("acao-invalida") : certo({ ...estado, resolucoes: jogo });
    }

    case "resolucoesComecar":
    case "resolucoesDistribuir":
    case "resolucoesRevelar":
    case "resolucoesAvancar":
    case "resolucoesEncerrar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      if (acao.tipo === "resolucoesComecar") {
        // Uma brincadeira de cada vez, e só com as brincadeiras abertas.
        if (estado.fase !== "hub" || estado.quiz !== null || estado.resolucoes !== null) {
          return falha("resolucoes-fechadas");
        }
        return certo({ ...estado, resolucoes: novoJogo() });
      }
      const jogo = estado.resolucoes;
      if (jogo === null) return falha("resolucoes-fechadas");
      if (acao.tipo === "resolucoesEncerrar") return certo({ ...estado, resolucoes: null });
      if (acao.tipo === "resolucoesDistribuir") {
        if (jogo.etapa !== "escrever") return falha("resolucoes-fechadas");
        const distribuido = distribuir(jogo, aleatorio);
        return distribuido === null ? falha("faltam-autores") : certo({ ...estado, resolucoes: distribuido });
      }
      const seguinte = acao.tipo === "resolucoesRevelar" ? revelarSemEsperar(jogo) : avancarResolucoes(jogo);
      return seguinte === null ? falha("resolucoes-fechadas") : certo({ ...estado, resolucoes: seguinte });
    }
  }
}

/** Chamado pelo relógio do servidor: se o tempo da pergunta aberta acabou, a resposta aparece. */
export function esgotarTempo(estado: EstadoFesta, agora: number): EstadoFesta {
  if (estado.quiz === null || !tempoEsgotado(estado.quiz, agora)) return estado;
  return { ...estado, quiz: revelar(estado.quiz) ?? estado.quiz };
}

export function visaoPublica(
  estado: EstadoFesta,
  sessao: string,
  conectadas: ReadonlySet<string>,
  participantes: Participante[],
  agora: number = Date.now(),
): EstadoPublico {
  const voce = pessoaDaSessao(estado, sessao);
  return {
    fase: estado.fase,
    voce,
    quiz: estado.quiz === null ? null : visaoDoQuiz(estado.quiz, voce, agora),
    resolucoes: estado.resolucoes === null ? null : visaoDasResolucoes(estado.resolucoes, voce),
    pessoas: participantes.map((p) => {
      const lugar = estado.lugares[p.id];
      return {
        id: p.id,
        nome: p.nome,
        artigo: p.artigo,
        foto: p.foto,
        conduz: p.conduz,
        entrou: lugar !== undefined,
        amuleto: lugar?.amuleto ?? null,
        cor: lugar?.cor ?? null,
        pronta: lugar?.pronta ?? false,
        ausente: lugar !== undefined && !conectadas.has(lugar.sessao),
      };
    }),
  };
}

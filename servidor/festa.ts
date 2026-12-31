import { faltaEntender } from "../compartilhado/regras";
import type {
  Acao,
  AmuletoId,
  Brincadeira,
  Campeoes,
  CorId,
  Entenderam,
  EstadoPublico,
  Fase,
  Motivo,
  Participante,
} from "../compartilhado/tipos";
import { TEMPO_POR_PERGUNTA_MS } from "../compartilhado/quiz";
import {
  avancar,
  comPrazo,
  lideres,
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
import { TEMPO_POR_LANCE_MS } from "../compartilhado/leilao";
import {
  avancar as avancarLeilao,
  comPrazo as comPrazoDeLance,
  darLance,
  novoLeilao,
  revelar as revelarLances,
  tempoEsgotado as lancesEsgotados,
  todosDeramLance,
  vencedores as vencedoresDoLeilao,
  visaoDoLeilao,
  type EstadoLeilao,
} from "./leilao/jogo";
import { TEMPO_POR_VOTACAO_MS } from "../compartilhado/resolucoes";
import {
  avancar as avancarResolucoes,
  comPrazo as comPrazoDeVoto,
  escrever,
  liberar,
  novoJogo,
  revelar as revelarCarta,
  tempoEsgotado as votacaoEsgotada,
  vencedores as vencedoresDasResolucoes,
  visaoDasResolucoes,
  votar,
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
  /** O "Leilão da Sorte" em andamento (só com as brincadeiras abertas), ou null. */
  leilao: EstadoLeilao | null;
  /** Quem ganhou cada brincadeira que chegou ao resultado. Só "recomeçar" apaga. */
  campeoes: Campeoes;
  /** Quem leu as regras de cada brincadeira e tocou em "Ok, entendi". Começar a brincadeira zera a lista dela. */
  entenderam: Entenderam;
}

export type Resultado = { ok: true; estado: EstadoFesta } | { ok: false; motivo: Motivo };

export function estadoInicial(): EstadoFesta {
  return { fase: "sala", lugares: {}, quiz: null, resolucoes: null, leilao: null, campeoes: {}, entenderam: {} };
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
    /** Quanto tempo cada votação das resoluções fica aberta. */
    tempoDeVotoMs?: number;
    /** Quanto tempo cada carta do leilão fica aberta para lances. */
    tempoDeLanceMs?: number;
    /** O sorteio de quem chama (ordem das cartas das resoluções e do leilão, e os desempates do leilão). */
    aleatorio?: () => number;
  } = {},
): Resultado {
  const {
    sorteadas = [],
    agora = Date.now(),
    tempoMs = TEMPO_POR_PERGUNTA_MS,
    tempoDeVotoMs = TEMPO_POR_VOTACAO_MS,
    tempoDeLanceMs = TEMPO_POR_LANCE_MS,
    aleatorio = Math.random,
  } = extras;
  const eu = pessoaDaSessao(estado, sessao);
  const meu = eu === null ? null : estado.lugares[eu];
  // Com o hub aberto, quem já está pronta não mexe mais no avatar nem sai.
  const travado = meu !== null && meu.pronta && estado.fase === "hub";
  const comMeuLugar = (novo: Lugar): Resultado =>
    certo({ ...estado, lugares: { ...estado.lugares, [eu as string]: novo } });
  /** Falta alguém pronto tocar em "Ok, entendi" nas regras desta brincadeira? */
  const faltaAlguemEntender = (brincadeira: Brincadeira): boolean => {
    const gente = participantes.map((p) => ({ id: p.id, conduz: p.conduz, pronta: estado.lugares[p.id]?.pronta ?? false }));
    return faltaEntender(gente, estado.entenderam[brincadeira]).length > 0;
  };
  /** A brincadeira começou: da próxima vez, todos confirmam as regras de novo. */
  const semEntendidos = (brincadeira: Brincadeira): Entenderam => {
    const { [brincadeira]: _zerada, ...resto } = estado.entenderam;
    return resto;
  };

  switch (acao.tipo) {
    case "entrar": {
      if (!participantes.some((p) => p.id === acao.pessoa)) return falha("pessoa-desconhecida");
      if (eu === acao.pessoa) return certo(estado);
      if (travado) return falha("hub-aberto");
      // Um lugar, um aparelho: quem já entrou só é escolhida em outro depois de sair do primeiro.
      if (estado.lugares[acao.pessoa] !== undefined) return falha("ocupado");
      const novo: Lugar = { sessao, amuleto: null, cor: null, pronta: false };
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

    case "liberarLugar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      if (!participantes.some((p) => p.id === acao.pessoa)) return falha("pessoa-desconhecida");
      // O próprio lugar se deixa saindo ("desfazer"), não por aqui.
      if (acao.pessoa === eu) return falha("acao-invalida");
      // O lugar fica livre como se a pessoa tivesse saído; o que ela já fez nas brincadeiras continua valendo.
      return certo({ ...estado, lugares: semLugar(estado.lugares, acao.pessoa) });
    }

    case "abrirHub":
    case "fecharHub":
    case "recomecar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      if (acao.tipo === "recomecar") return certo(estadoInicial());
      // Voltar todos para a sala encerra a partida que estiver aberta.
      if (acao.tipo === "fecharHub") return certo({ ...estado, fase: "sala", quiz: null, resolucoes: null, leilao: null });
      return certo({ ...estado, fase: "hub" });
    }

    case "entendi": {
      if (meu === null) return falha("sem-lugar");
      if (!meu.pronta) return falha("avatar-incompleto");
      if (estado.fase !== "hub") return falha("acao-invalida");
      const lista = estado.entenderam[acao.brincadeira] ?? [];
      if (lista.includes(eu as string)) return certo(estado);
      // Na ordem da lista de participantes, para todos os celulares verem igual.
      const nova = participantes.map((p) => p.id).filter((id) => id === eu || lista.includes(id));
      return certo({ ...estado, entenderam: { ...estado.entenderam, [acao.brincadeira]: nova } });
    }

    case "quizResponder": {
      if (meu === null) return falha("sem-lugar");
      if (!meu.pronta) return falha("avatar-incompleto");
      if (estado.quiz === null || estado.quiz.etapa !== "pergunta") return falha("quiz-fechado");
      if (tempoEsgotado(estado.quiz, agora)) return falha("quiz-fechado");
      const pergunta = estado.quiz.perguntas[estado.quiz.rodada];
      if (pergunta === undefined || !respostaValida(pergunta, acao.resposta)) return falha("acao-invalida");
      // Responder não revela nada: enquanto a pergunta está aberta, dá para trocar a resposta.
      const quiz = responder(estado.quiz, eu as string, acao.resposta);
      return quiz === null ? falha("quiz-fechado") : certo({ ...estado, quiz });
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
        if (estado.resolucoes !== null || estado.leilao !== null) return falha("quiz-fechado");
        if (estado.quiz !== null && estado.quiz.etapa !== "fim") return falha("quiz-fechado");
        if (faltaAlguemEntender("retrospectiva")) return falha("faltam-entender");
        const nova = novaPartida(sorteadas);
        if (nova === null) return falha("sem-perguntas");
        return certo({ ...estado, entenderam: semEntendidos("retrospectiva"), quiz: comPrazo(nova, agora, tempoMs) });
      }
      if (estado.quiz === null) return falha("quiz-fechado");
      if (acao.tipo === "quizEncerrar") return certo({ ...estado, quiz: null });
      if (acao.tipo === "quizValidar") {
        const validado = validar(estado.quiz, acao.pessoa, acao.vale);
        return validado === null ? falha("quiz-fechado") : certo({ ...estado, quiz: validado });
      }
      if (acao.tipo === "quizRevelar") {
        const revelada = revelar(estado.quiz);
        if (revelada === null) return falha("quiz-fechado");
        // Antes de o tempo acabar, a resposta só é exibida com todo mundo que está pronto tendo respondido.
        const jogando = Object.keys(estado.lugares).filter((p) => estado.lugares[p]?.pronta);
        return todosResponderam(estado.quiz, jogando) ? certo({ ...estado, quiz: revelada }) : falha("faltam-respostas");
      }
      const quiz = avancar(estado.quiz);
      if (quiz === null) return falha("quiz-fechado");
      // Chegou ao resultado: quem ganhou fica guardado para o painel de brincadeiras.
      const campeoes = quiz.etapa === "fim" ? { ...estado.campeoes, retrospectiva: lideres(quiz) } : estado.campeoes;
      return certo({ ...estado, campeoes, quiz: comPrazo(quiz, agora, tempoMs) });
    }

    case "resolucoesEscrever":
    case "resolucoesVotar": {
      if (meu === null) return falha("sem-lugar");
      if (!meu.pronta) return falha("avatar-incompleto");
      if (estado.resolucoes === null) return falha("resolucoes-fechadas");
      const etapa = acao.tipo === "resolucoesEscrever" ? "escrever" : "votar";
      if (estado.resolucoes.etapa !== etapa) return falha("resolucoes-fechadas");
      if (acao.tipo === "resolucoesEscrever") {
        const { resolucoes, desejos, palavra } = acao;
        const jogo = escrever(estado.resolucoes, eu as string, { resolucoes, desejos, palavra });
        return jogo === null ? falha("acao-invalida") : certo({ ...estado, resolucoes: jogo });
      }
      // O voto que chega depois do tempo não entra: o relógio do servidor já vai revelar a carta.
      if (votacaoEsgotada(estado.resolucoes, agora)) return falha("resolucoes-fechadas");
      const jogo = votar(estado.resolucoes, eu as string, acao.em);
      return jogo === null ? falha("acao-invalida") : certo({ ...estado, resolucoes: jogo });
    }

    case "resolucoesComecar":
    case "resolucoesLiberar":
    case "resolucoesAvancar":
    case "resolucoesEncerrar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      if (acao.tipo === "resolucoesComecar") {
        // Uma brincadeira de cada vez, e só com as brincadeiras abertas.
        if (estado.fase !== "hub" || estado.quiz !== null || estado.resolucoes !== null || estado.leilao !== null) {
          return falha("resolucoes-fechadas");
        }
        if (faltaAlguemEntender("resolucoes")) return falha("faltam-entender");
        return certo({ ...estado, entenderam: semEntendidos("resolucoes"), resolucoes: novoJogo() });
      }
      const jogo = estado.resolucoes;
      if (jogo === null) return falha("resolucoes-fechadas");
      if (acao.tipo === "resolucoesEncerrar") return certo({ ...estado, resolucoes: null });
      if (acao.tipo === "resolucoesLiberar") {
        if (jogo.etapa !== "escrever") return falha("resolucoes-fechadas");
        const liberado = liberar(jogo, aleatorio);
        if (liberado === null) return falha("faltam-autores");
        return certo({ ...estado, resolucoes: comPrazoDeVoto(liberado, agora, tempoDeVotoMs) });
      }
      const seguinte = avancarResolucoes(jogo);
      if (seguinte === null) return falha("resolucoes-fechadas");
      // Chegou ao resultado: quem ganhou fica guardado para o painel de brincadeiras.
      const campeoes =
        seguinte.etapa === "fim" ? { ...estado.campeoes, resolucoes: vencedoresDasResolucoes(seguinte) } : estado.campeoes;
      // A carta seguinte abre com o tempo cheio.
      return certo({ ...estado, campeoes, resolucoes: comPrazoDeVoto(seguinte, agora, tempoDeVotoMs) });
    }

    case "leilaoLance": {
      if (meu === null) return falha("sem-lugar");
      if (!meu.pronta) return falha("avatar-incompleto");
      if (estado.leilao === null || estado.leilao.etapa !== "lance") return falha("leilao-fechado");
      // O lance que chega depois do tempo não entra: o relógio do servidor já vai revelar.
      if (lancesEsgotados(estado.leilao, agora)) return falha("leilao-fechado");
      const leilao = darLance(estado.leilao, eu as string, acao.valor);
      return leilao === null ? falha("acao-invalida") : certo({ ...estado, leilao });
    }

    case "leilaoComecar":
    case "leilaoRevelar":
    case "leilaoAvancar":
    case "leilaoEncerrar": {
      if (meu === null) return falha("sem-lugar");
      if (!participantes.some((p) => p.id === eu && p.conduz)) return falha("so-quem-conduz");
      /** Quem está pronto, na ordem da lista de participantes. */
      const prontos = participantes.map((p) => p.id).filter((p) => estado.lugares[p]?.pronta);
      if (acao.tipo === "leilaoComecar") {
        // Uma brincadeira de cada vez, e só com as brincadeiras abertas.
        if (estado.fase !== "hub" || estado.quiz !== null || estado.resolucoes !== null || estado.leilao !== null) {
          return falha("leilao-fechado");
        }
        if (faltaAlguemEntender("leilao")) return falha("faltam-entender");
        const novo = novoLeilao(prontos, aleatorio);
        if (novo === null) return falha("faltam-jogadores");
        return certo({ ...estado, entenderam: semEntendidos("leilao"), leilao: comPrazoDeLance(novo, agora, tempoDeLanceMs) });
      }
      const leilao = estado.leilao;
      if (leilao === null) return falha("leilao-fechado");
      if (acao.tipo === "leilaoEncerrar") return certo({ ...estado, leilao: null });
      if (acao.tipo === "leilaoRevelar") {
        const revelado = revelarLances(leilao, aleatorio);
        if (revelado === null) return falha("leilao-fechado");
        // Antes de o tempo acabar, os lances só são revelados com todos os jogadores presentes tendo dado lance.
        if (!todosDeramLance(leilao, prontos)) return falha("faltam-lances");
        // Deu empate: a carta continua aberta, com o tempo cheio, só para quem empatou.
        return certo({ ...estado, leilao: comPrazoDeLance(revelado, agora, tempoDeLanceMs) });
      }
      const seguinte = avancarLeilao(leilao);
      if (seguinte === null) return falha("leilao-fechado");
      // Chegou ao resultado: quem ganhou fica guardado para o painel de brincadeiras.
      const campeoes = seguinte.etapa === "fim" ? { ...estado.campeoes, leilao: vencedoresDoLeilao(seguinte) } : estado.campeoes;
      // A carta seguinte abre com o tempo cheio.
      return certo({ ...estado, campeoes, leilao: comPrazoDeLance(seguinte, agora, tempoDeLanceMs) });
    }
  }
}

/**
 * Chamado pelo relógio do servidor: se o tempo da pergunta aberta (ou da votação, ou dos lances)
 * acabou, a resposta (ou quem escreveu, ou os lances) aparece.
 */
export function esgotarTempo(
  estado: EstadoFesta,
  agora: number,
  aleatorio: () => number = Math.random,
  tempoDeLanceMs: number = TEMPO_POR_LANCE_MS,
): EstadoFesta {
  if (estado.leilao !== null && lancesEsgotados(estado.leilao, agora)) {
    const fechado = revelarLances(estado.leilao, aleatorio);
    // Deu empate: a carta continua aberta, com o tempo cheio, só para quem empatou.
    return fechado === null ? estado : { ...estado, leilao: comPrazoDeLance(fechado, agora, tempoDeLanceMs) };
  }
  if (estado.quiz !== null && tempoEsgotado(estado.quiz, agora)) {
    return { ...estado, quiz: revelar(estado.quiz) ?? estado.quiz };
  }
  if (estado.resolucoes !== null && votacaoEsgotada(estado.resolucoes, agora)) {
    return { ...estado, resolucoes: revelarCarta(estado.resolucoes) ?? estado.resolucoes };
  }
  return estado;
}

/** O instante (ms) em que o relógio do servidor tem de agir, ou null se nada está contando tempo. */
export function proximoPrazo(estado: EstadoFesta): number | null {
  if (estado.quiz?.etapa === "pergunta" && estado.quiz.prazo !== null) return estado.quiz.prazo;
  if (estado.resolucoes?.etapa === "votar" && estado.resolucoes.prazo !== null) return estado.resolucoes.prazo;
  if (estado.leilao?.etapa === "lance" && estado.leilao.prazo !== null) return estado.leilao.prazo;
  return null;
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
    campeoes: estado.campeoes,
    entenderam: estado.entenderam,
    quiz: estado.quiz === null ? null : visaoDoQuiz(estado.quiz, voce, agora),
    resolucoes: estado.resolucoes === null ? null : visaoDasResolucoes(estado.resolucoes, voce, agora),
    leilao: estado.leilao === null ? null : visaoDoLeilao(estado.leilao, voce, agora),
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

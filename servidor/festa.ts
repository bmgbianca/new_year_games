import type { Acao, AmuletoId, CorId, EstadoPublico, Fase, Motivo, Participante } from "../compartilhado/tipos";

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
}

export type Resultado = { ok: true; estado: EstadoFesta } | { ok: false; motivo: Motivo };

export function estadoInicial(): EstadoFesta {
  return { fase: "sala", lugares: {} };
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
): Resultado {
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
      return certo({ ...estado, fase: acao.tipo === "abrirHub" ? "hub" : "sala" });
    }
  }
}

export function visaoPublica(
  estado: EstadoFesta,
  sessao: string,
  conectadas: ReadonlySet<string>,
  participantes: Participante[],
): EstadoPublico {
  return {
    fase: estado.fase,
    voce: pessoaDaSessao(estado, sessao),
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

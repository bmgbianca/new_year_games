/* As brincadeiras do hub. Cada uma abre a sua tela de regras. */
export interface Jogo {
  id: string;
  icone: string;
  cor: string;
  titulo: string;
  texto: string;
  meta: [duracao: string, formato: string];
}

export const JOGOS: Jogo[] = [
  {
    id: "retrospectiva",
    icone: "🗓️",
    cor: "var(--azul)",
    titulo: "Retrospectiva 2026",
    texto: "Perguntas sobre o que rolou em 2026. Quem lembra melhor?",
    meta: ["15 min", "Cada um por si"],
  },
  {
    id: "resolucoes",
    icone: "✍️",
    cor: "var(--roxo)",
    titulo: "De quem é a resolução?",
    texto: "Resoluções, desejos e a palavra de 2027. Vote em quem escreveu cada um.",
    meta: ["30 min", "Cada um por si"],
  },
  {
    id: "leilao",
    icone: "💰",
    cor: "var(--laranja)",
    titulo: "Leilão da Sorte",
    texto: "Doze simpatias de Ano Novo vão a leilão. Dê lances secretos e junte pontos.",
    meta: ["15 min", "Cada um por si"],
  },
];

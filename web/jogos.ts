/* As brincadeiras do hub. A Retrospectiva já abre as regras; as outras ainda estão "Em preparação". */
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
    id: "bingo",
    icone: "🎱",
    cor: "var(--rosa)",
    titulo: "Bingo da Virada",
    texto: "Cartelas com desejos para o ano novo no lugar dos números.",
    meta: ["10 min", "Todos juntos"],
  },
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
    id: "cinema",
    icone: "🎬",
    cor: "var(--laranja)",
    titulo: "Linha do Tempo do Cinema",
    texto: "Encaixe cada filme no lugar certo da sua linha do tempo.",
    meta: ["30 min", "Em turnos"],
  },
];

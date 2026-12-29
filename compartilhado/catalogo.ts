/* Os amuletos e as cores da festa. Usado pelo servidor (para validar) e pelas telas (para mostrar). */

export const AMULETOS = [
  { id: "roma", nome: "Romã" },
  { id: "uva", nome: "Uva" },
  { id: "ondas", nome: "Ondas" },
  { id: "pe-direito", nome: "Pé direito" },
  { id: "roupa-branca", nome: "Roupa branca" },
  { id: "louro", nome: "Folha de louro" },
  { id: "lentilha", nome: "Lentilha" },
] as const;

export type AmuletoId = (typeof AMULETOS)[number]["id"];

export const CORES = [
  { id: "amarelo", nome: "Amarelo", desejo: "riqueza e abundância", hex: "#ffd23f", texto: "#2a1f4d" },
  { id: "branco", nome: "Branco", desejo: "paz", hex: "#ffffff", texto: "#2a1f4d" },
  { id: "verde", nome: "Verde", desejo: "esperança e saúde", hex: "#5fdd9d", texto: "#2a1f4d" },
  { id: "rosa", nome: "Rosa", desejo: "amor", hex: "#ff8fc7", texto: "#2a1f4d" },
  { id: "vermelho", nome: "Vermelho", desejo: "paixão e força", hex: "#ff6b6b", texto: "#2a1f4d" },
  { id: "azul", nome: "Azul", desejo: "tranquilidade e harmonia", hex: "#5cc8ff", texto: "#2a1f4d" },
  { id: "laranja", nome: "Laranja", desejo: "coragem e energia", hex: "#ff9f43", texto: "#2a1f4d" },
  { id: "roxo", nome: "Roxo", desejo: "espiritualidade e equilíbrio interior", hex: "#b69cff", texto: "#2a1f4d" },
  { id: "preto", nome: "Preto", desejo: "poder e independência", hex: "#1b1626", texto: "#ffffff" },
] as const;

export type CorId = (typeof CORES)[number]["id"];

export const ehAmuleto = (valor: unknown): valor is AmuletoId => AMULETOS.some((a) => a.id === valor);
export const ehCor = (valor: unknown): valor is CorId => CORES.some((c) => c.id === valor);

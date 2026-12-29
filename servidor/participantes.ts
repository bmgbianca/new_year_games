import type { Participante } from "../compartilhado/tipos";

/* As sete pessoas da festa. Mora só no servidor: nomes e fotos nunca entram no pacote das telas.
   Por enquanto são os nomes de exemplo do protótipo; os reais entram na Tarefa 9. */
export const PARTICIPANTES: Participante[] = [
  { id: "roberto", nome: "Roberto", foto: null, conduz: false },
  { id: "helena", nome: "Helena", foto: null, conduz: false },
  { id: "camila", nome: "Camila", foto: null, conduz: false },
  { id: "marina", nome: "Marina", foto: null, conduz: true },
  { id: "diego", nome: "Diego", foto: null, conduz: false },
  { id: "rafael", nome: "Rafael", foto: null, conduz: false },
  { id: "lucas", nome: "Lucas", foto: null, conduz: false },
];

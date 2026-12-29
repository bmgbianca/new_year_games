import { existsSync } from "node:fs";
import { join } from "node:path";
import { AMULETOS } from "../compartilhado/catalogo";
import type { Participante } from "../compartilhado/tipos";
import { NOME_DE_FOTO } from "./nome-de-foto";

/* As sete pessoas da festa, na ordem em que aparecem na tela "Quem é você?".
   Mora só no servidor: nomes e fotos nunca entram no pacote das telas.
   `artigo` é o que vai antes do nome na tela ("Sou a Denise!", "Sou o Lucas!"), como a Bianca informou.
   `foto` é o nome do arquivo dentro da pasta fotos/. Só uma pessoa tem `conduz: true`. */
export const PARTICIPANTES: Participante[] = [
  { id: "bianca", nome: "Bianca", artigo: "a", foto: "bianca.jpg", conduz: true },
  { id: "denise", nome: "Denise", artigo: "a", foto: "denise.jpg", conduz: false },
  { id: "giovanni", nome: "Giovanni", artigo: "o", foto: "giovanni.jpg", conduz: false },
  { id: "lucas", nome: "Lucas", artigo: "o", foto: "lucas.jpg", conduz: false },
  { id: "pedro", nome: "Pedro", artigo: "o", foto: "pedro.jpg", conduz: false },
  { id: "sergio", nome: "Sérgio", artigo: "o", foto: "sergio.jpg", conduz: false },
  { id: "talita", nome: "Talita", artigo: "a", foto: "talita.jpg", conduz: false },
];

/**
 * Confere a lista antes de a festa começar e devolve os problemas encontrados (vazio = tudo certo).
 * Um erro de digitação aqui (ninguém conduzindo, foto com nome errado) só apareceria na hora da festa.
 */
export function conferirParticipantes(lista: Participante[], pastaFotos: string): string[] {
  const problemas: string[] = [];
  if (lista.length === 0) problemas.push("A lista de participantes está vazia.");
  if (lista.length > AMULETOS.length) {
    problemas.push(`Há ${lista.length} participantes, mas só ${AMULETOS.length} amuletos (um por pessoa).`);
  }
  const conduzem = lista.filter((p) => p.conduz).length;
  if (conduzem !== 1) problemas.push(`Exatamente uma pessoa precisa ter conduz: true; agora são ${conduzem}.`);

  const ids = new Set<string>();
  const nomes = new Set<string>();
  for (const p of lista) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(p.id)) {
      problemas.push(`O id "${p.id}" precisa ter só minúsculas sem acento, números e hífen.`);
    }
    if (ids.has(p.id)) problemas.push(`Id repetido: ${p.id}.`);
    ids.add(p.id);
    const nome = p.nome.trim();
    if (nome === "") problemas.push(`A pessoa "${p.id}" está sem nome.`);
    else if (nomes.has(nome)) problemas.push(`Dois participantes com o mesmo nome na tela: ${nome}.`);
    nomes.add(nome);
    if (p.artigo !== "a" && p.artigo !== "o") {
      problemas.push(`Falta o artigo ("a" ou "o") de ${nome || p.id}.`);
    }
    if (p.foto !== null) {
      if (!NOME_DE_FOTO.test(p.foto)) {
        problemas.push(`O nome da foto "${p.foto}" precisa ser como "ana.jpg": minúsculas, sem acento nem pastas.`);
      } else if (!existsSync(join(pastaFotos, p.foto))) {
        problemas.push(`A foto ${p.foto} não está na pasta ${pastaFotos}.`);
      }
    }
  }
  return problemas;
}

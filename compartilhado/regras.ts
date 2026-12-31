/* Ler as regras: quem joga toca em "Ok, entendi", e quem conduz só começa a brincadeira depois de todos. */

/**
 * Quem ainda falta tocar em "Ok, entendi" (ids, na ordem recebida): os prontos que não conduzem.
 * Quem conduz não entra na conta: o botão dela é o de começar.
 */
export function faltaEntender(
  pessoas: readonly { id: string; conduz: boolean; pronta: boolean }[],
  entenderam: readonly string[] | undefined,
): string[] {
  return pessoas.filter((p) => p.pronta && !p.conduz && !(entenderam ?? []).includes(p.id)).map((p) => p.id);
}

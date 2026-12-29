import { flushSync } from "react-dom";

/* A animação de escolha: o item tocado "viaja" da grade até o centro e cresce, e os outros somem.
   Quem faz o movimento é o próprio navegador (transição entre dois estados da tela). */

/** O navegador sabe animar a passagem de um estado da tela para o outro? */
export function sabeTransitar(): boolean {
  return "startViewTransition" in document && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Faz a mudança com a animação do navegador, quando ele tem; sem ela, muda na hora. */
export function comTransicao(mudar: () => void): Promise<void> {
  if (!sabeTransitar()) {
    mudar();
    return Promise.resolve();
  }
  return document
    .startViewTransition(() => flushSync(mudar))
    .finished.then(
      () => undefined,
      () => undefined,
    );
}

/** O nome que liga o item da grade ao item grande do centro, para o navegador animar de um ao outro. */
export const VIAJANTE = { viewTransitionName: "escolhida" } as const;

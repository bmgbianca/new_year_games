import type { CSSProperties } from "react";

const LETRAS: [letra: string, cor: string, giro: number][] = [
  ["V", "vermelho", -5],
  ["i", "laranja", 3],
  ["r", "amarelo", -3],
  ["a", "verde", 4],
  ["d", "azul", -4],
  ["a", "roxo", 5],
  ["p", "rosa", -3],
  ["p", "laranja", 4],
];

/** O logo "Viradapp", uma cor por letra. Grande abre o app; pequena fica no topo das outras telas. */
export function Marca({ tamanho }: { tamanho: "grande" | "pequena" }) {
  const letras = LETRAS.map(([letra, cor, giro], i) => (
    <span key={i} style={{ "--c": `var(--${cor})`, "--giro": `${giro}deg` } as CSSProperties}>
      {letra}
    </span>
  ));
  if (tamanho === "pequena") {
    return (
      <span className="marquinha" aria-label="Viradapp">
        {letras}
      </span>
    );
  }
  return (
    <div className="marca">
      <h1 aria-label="Viradapp">{letras}</h1>
      <div className="ano">2027</div>
    </div>
  );
}

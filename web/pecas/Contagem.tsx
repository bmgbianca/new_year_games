import { useEffect, useState, type CSSProperties } from "react";

/** Meia-noite de 1º de janeiro de 2027, no horário do aparelho. */
const VIRADA = new Date(2027, 0, 1, 0, 0, 0).getTime();
const CORES_DO_RELOGIO = ["var(--amarelo)", "var(--rosa)", "var(--azul)", "var(--verde)"];

export function Contagem() {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const relogio = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(relogio);
  }, []);

  const falta = VIRADA - agora;
  if (falta <= 0) {
    return (
      <section className="contagem" aria-label="Contagem regressiva para 2027">
        <div className="legenda">Chegou!</div>
        <div className="relogio">
          <div className="festa">Feliz 2027!</div>
        </div>
      </section>
    );
  }

  const segundos = Math.floor(falta / 1000);
  const partes: [number, string][] = [
    [Math.floor(segundos / 86400), "dias"],
    [Math.floor((segundos % 86400) / 3600), "horas"],
    [Math.floor((segundos % 3600) / 60), "min"],
    [segundos % 60, "seg"],
  ];
  return (
    <section className="contagem" aria-label="Contagem regressiva para 2027">
      <div className="legenda">Faltam para 2027</div>
      <div className="relogio">
        {partes.map(([valor, rotulo], i) => (
          <div key={rotulo} style={{ "--c": CORES_DO_RELOGIO[i] } as CSSProperties}>
            <b>{String(valor).padStart(2, "0")}</b>
            <span>{rotulo}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

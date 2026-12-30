import { useEffect, useState } from "react";

/**
 * Quantos milissegundos faltam para o tempo fechar. O servidor diz quanto falta na hora em que
 * manda a notícia, e a contagem segue daqui, sem depender da hora certa no relógio do celular.
 */
export function useResta(restaMs: number | null): number | null {
  const [fim, setFim] = useState<number | null>(null);
  const [agora, setAgora] = useState(() => performance.now());
  useEffect(() => {
    setFim(restaMs === null ? null : performance.now() + restaMs);
    setAgora(performance.now());
    if (restaMs === null) return;
    const relogio = window.setInterval(() => setAgora(performance.now()), 200);
    return () => window.clearInterval(relogio);
  }, [restaMs]);
  return fim === null ? restaMs : Math.max(0, fim - agora);
}

/** O cronômetro: os segundos que faltam e uma barra que esvazia. Fica vermelho quando faltam `alerta` segundos. */
export function Cronometro({ resta, total, alerta }: { resta: number; total: number; alerta: number }) {
  const segundos = Math.ceil(resta / 1000);
  const acabando = segundos <= alerta;
  return (
    <div className={acabando ? "cronometro acabando" : "cronometro"} role="timer" aria-label={`Faltam ${segundos} segundos`}>
      <span className="trilho">
        <span className="barra" style={{ width: `${Math.min(100, (resta / total) * 100)}%` }} />
      </span>
      <b>{segundos}s</b>
    </div>
  );
}

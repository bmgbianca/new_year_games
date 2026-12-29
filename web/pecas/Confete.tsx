import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export interface ConfeteRef {
  /** Solta uma explosão de confete no meio da tela. */
  festejar(): void;
}

interface Peca {
  x: number;
  y: number;
  t: number;
  cor: string;
  forma: number;
  giro: number;
  vg: number;
  vy: number;
  vx: number;
  balanco: number;
  solta: boolean;
}

const TONS = ["#ffd23f", "#ff9f43", "#ff6b6b", "#ff8fc7", "#b69cff", "#5cc8ff", "#5fdd9d"];

/** O confete que cai devagar no fundo de todas as telas. Com "reduzir movimento", fica parado. */
export function Confete({ ref }: { ref?: Ref<ConfeteRef> }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const explodir = useRef<() => void>(() => {});
  useImperativeHandle(ref, () => ({ festejar: () => explodir.current() }), []);

  useEffect(() => {
    const canvas = tela.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let L = 0;
    let A = 0;
    let pecas: Peca[] = [];
    let quadro = 0;
    let antes = performance.now();

    const novaPeca = (noTopo: boolean): Peca => ({
      x: Math.random() * L,
      y: noTopo ? -20 : Math.random() * A,
      t: Math.random() * 7 + 6,
      cor: TONS[Math.floor(Math.random() * TONS.length)],
      forma: Math.floor(Math.random() * 3),
      giro: Math.random() * Math.PI * 2,
      vg: (Math.random() - 0.5) * 0.002,
      vy: Math.random() * 0.018 + 0.012,
      vx: 0,
      balanco: Math.random() * Math.PI * 2,
      solta: false,
    });

    function pintar(p: Peca): void {
      ctx!.save();
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.giro);
      ctx!.fillStyle = p.cor;
      ctx!.beginPath();
      if (p.forma === 0) {
        ctx!.arc(0, 0, p.t / 2, 0, Math.PI * 2);
      } else if (p.forma === 1) {
        ctx!.rect(-p.t / 2, -p.t / 4, p.t, p.t / 2);
      } else {
        ctx!.moveTo(0, -p.t / 2);
        ctx!.lineTo(p.t / 2, p.t / 2);
        ctx!.lineTo(-p.t / 2, p.t / 2);
        ctx!.closePath();
      }
      ctx!.fill();
      ctx!.restore();
    }

    function desenhar(agora: number): void {
      const dt = Math.min(agora - antes, 50);
      antes = agora;
      ctx!.clearRect(0, 0, L, A);
      ctx!.globalAlpha = 0.8;
      pecas = pecas.filter((p) => !(p.solta && p.y > A + 30));
      for (const p of pecas) {
        if (!calmo) {
          if (p.solta) {
            p.vy += 0.0009 * dt;
            p.vx *= 0.99;
            p.x += p.vx * dt;
          } else {
            p.x += Math.sin(agora * 0.0008 + p.balanco) * 0.012 * dt;
          }
          p.y += p.vy * dt;
          p.giro += p.vg * dt;
          if (!p.solta && p.y > A + 20) Object.assign(p, novaPeca(true));
        }
        pintar(p);
      }
      ctx!.globalAlpha = 1;
      if (!calmo) quadro = requestAnimationFrame(desenhar);
    }

    function medir(): void {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      L = window.innerWidth;
      A = window.innerHeight;
      canvas!.width = L * dpr;
      canvas!.height = A * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      pecas = Array.from({ length: 34 }, () => novaPeca(false));
      if (calmo) desenhar(performance.now());
    }

    explodir.current = () => {
      if (calmo) return;
      for (let i = 0; i < 70; i++) {
        const p = novaPeca(true);
        p.x = L / 2 + (Math.random() - 0.5) * 60;
        p.y = A * 0.35;
        const angulo = Math.random() * Math.PI * 2;
        const forca = Math.random() * 0.45 + 0.15;
        p.vx = Math.cos(angulo) * forca;
        p.vy = Math.sin(angulo) * forca - 0.25;
        p.vg = (Math.random() - 0.5) * 0.02;
        p.solta = true;
        pecas.push(p);
      }
    };

    medir();
    window.addEventListener("resize", medir);
    if (!calmo) quadro = requestAnimationFrame(desenhar);
    return () => {
      window.removeEventListener("resize", medir);
      cancelAnimationFrame(quadro);
      explodir.current = () => {};
    };
  }, []);

  return <canvas id="confete" ref={tela} aria-hidden="true" />;
}

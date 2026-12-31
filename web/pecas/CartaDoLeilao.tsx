import type { CSSProperties } from "react";
import { cartaDoLeilao, type CartaId } from "../../compartilhado/leilao";
import { pontosDaCarta } from "../textos";

/* As doze cartas do Leilão da Sorte: o nome em cima, o desenho no meio e os pontos embaixo.
   Os desenhos são textos fixos deste arquivo, no mesmo traço dos amuletos. */

const TINTA = "#2a1f4d";

/** Uma semente de romã, inclinada, com um brilho. */
const semente = (x: number, y: number, giro: number): string =>
  `<g transform="rotate(${giro} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="7.5" ry="10" fill="#ff6b6b"/>` +
  `<ellipse cx="${x - 2.6}" cy="${y - 4}" rx="1.7" ry="3" fill="#ffffff" stroke="none"/></g>`;

/** Uma uva verde, com um brilho. */
const uva = (x: number, y: number): string =>
  `<circle cx="${x}" cy="${y}" r="9" fill="#c5ee7d"/><circle cx="${x - 3}" cy="${y - 3}" r="2" fill="#ffffff" stroke="none"/>`;

/** Uma onda que atravessa o desenho: a faixa de mar e, por cima, a linha da crista. */
function onda(y: number, cor: string): string {
  const crista = `M4 ${y}q7.33-9 14.67 0t14.67 0 14.67 0 14.67 0 14.67 0 14.65 0`;
  return `<path d="${crista}V92H4z" fill="${cor}" stroke="none"/><path d="${crista}"/>`;
}

/** O sapato de lado, com o cano aberto em cima (é dali que sai a nota). */
const sapato = (cor: string): string =>
  `<path d="M8 72c0-12 10-17 20-18l11-18h18v19c12 2 30 6 31 17z" fill="${cor}"/>` +
  '<path d="M34 51l9 4M39 44l9 4"/>' +
  '<rect x="5" y="72" width="86" height="11" rx="5.5" fill="#ffffff"/>';

/** Um brilho de quatro pontas. */
const brilho = (x: number, y: number, r: number): string => `<path d="M${x} ${y - r}v${2 * r}M${x - r} ${y}h${2 * r}"/>`;

const ARTES: Record<CartaId, string> = {
  lentilhas:
    '<path d="M31 27c-4-5 4-7 0-12M48 24c-4-5 4-7 0-12M65 27c-4-5 4-7 0-12"/>' +
    '<path d="M15 60c2-30 64-30 66 0z" fill="#ff9f43"/>' +
    `<g fill="${TINTA}" stroke="none"><circle cx="30" cy="54" r="2.2"/><circle cx="40" cy="46" r="2.2"/>` +
    '<circle cx="52" cy="43" r="2.2"/><circle cx="62" cy="49" r="2.2"/><circle cx="46" cy="54" r="2.2"/>' +
    '<circle cx="68" cy="56" r="2.2"/><circle cx="57" cy="56" r="2.2"/></g>' +
    '<path d="M5 60h86c0 13-15 22-43 22S5 73 5 60z" fill="#ffffff"/>' +
    '<path d="M34 86h28"/>',
  louro:
    '<g transform="rotate(20 58 30)"><path d="M58 3c14 11 14 38 0 52C44 41 44 14 58 3z" fill="#5fdd9d"/>' +
    '<path d="M58 12v42M58 24l6-6M58 24l-6-6M58 35l7-7M58 35l-7-7"/></g>' +
    '<rect x="9" y="40" width="78" height="46" rx="10" fill="#ff9f43"/>' +
    '<path d="M9 55h54"/>' +
    '<rect x="61" y="52" width="26" height="18" rx="7" fill="#ffd23f"/>' +
    `<circle cx="71" cy="61" r="2.6" fill="${TINTA}" stroke="none"/>`,
  roma:
    semente(24, 21, -14) +
    semente(48, 20, 9) +
    semente(72, 22, -6) +
    semente(23, 48, 12) +
    semente(48, 48, -10) +
    semente(73, 47, 7) +
    semente(24, 75, -8) +
    semente(49, 76, 13) +
    semente(72, 74, -12),
  uvas:
    '<path d="M48 16V5"/><path d="M48 8c6-8 16-7 19-2-4 6-14 7-19 2z" fill="#5fdd9d"/>' +
    [31, 48, 65].map((x) => uva(x, 25)).join("") +
    [22.5, 39.5, 56.5, 73.5].map((x) => uva(x, 40)).join("") +
    [31, 48, 65].map((x) => uva(x, 55)).join("") +
    [39.5, 56.5].map((x) => uva(x, 70)).join(""),
  ondas: [14, 25, 36, 47, 58, 69, 80].map((y, i) => onda(y, i % 2 === 0 ? "#5cc8ff" : "#a8e1ff")).join(""),
  ervas:
    '<path d="M27 40V15"/>' +
    '<path d="M27 30c-9-1-13-7-12-13 7 0 12 5 12 13zM27 30c9-1 13-7 12-13-7 0-12 5-12 13z" fill="#5fdd9d"/>' +
    '<path d="M27 16c-5-1-7-5-6-9 4 0 6 4 6 9zM27 16c5-1 7-5 6-9-4 0-6 4-6 9z" fill="#5fdd9d"/>' +
    '<path d="M50 40V26"/>' +
    '<path d="M50 34c-7-1-10-5-9-10 5 0 9 4 9 10zM50 34c7-1 10-5 9-10-5 0-9 4-9 10z" fill="#5fdd9d"/>' +
    '<circle cx="68" cy="31" r="6" fill="#ffffff"/><circle cx="79" cy="20" r="4" fill="#ffffff"/>' +
    '<circle cx="66" cy="14" r="2.6" fill="#ffffff"/>' +
    '<path d="M28 80l-5 10M68 80l5 10"/>' +
    '<path d="M10 46h76v12a24 24 0 0 1-24 24H34a24 24 0 0 1-24-24z" fill="#ffffff"/>' +
    '<path d="M18 62c2 6 6 10 11 12"/>' +
    '<rect x="5" y="39" width="86" height="10" rx="5" fill="#b69cff"/>',
  espumante:
    brilho(17, 24, 6) +
    brilho(79, 16, 5) +
    brilho(81, 50, 4) +
    '<path d="M32 7h32l-4 42c-1 11-23 11-24 0z" fill="#ffffff"/>' +
    '<path d="M33.8 26h28.4l-2.2 23c-1 11-23 11-24 0z" fill="#ffd23f"/>' +
    '<g fill="#ffffff" stroke="none"><circle cx="41" cy="33" r="2.2"/><circle cx="54" cy="31" r="1.7"/>' +
    '<circle cx="49" cy="20" r="1.8"/><circle cx="43" cy="15" r="1.4"/></g>' +
    `<circle cx="48" cy="45" r="6.5" stroke="${TINTA}" stroke-width="7.5"/>` +
    '<circle cx="48" cy="45" r="6.5" stroke="#ff9f43" stroke-width="3"/>' +
    '<path d="M48 31.5l4 4-4 4-4-4z" fill="#5cc8ff" stroke-width="2.4"/>' +
    '<path d="M48 58v23"/>' +
    '<path d="M31 88c0-9 34-9 34 0z" fill="#ffffff"/>',
  branco:
    brilho(11, 54, 6) +
    brilho(85, 60, 5) +
    '<path d="M29 44h38l5 45H54l-6-28-6 28H24z" fill="#ffffff"/>' +
    '<path d="M36 7 21 13l-7 15 11 4 3-5v21h40V27l3 5 11-4-7-15-15-6c-2 7-22 7-24 0z" fill="#ffffff"/>' +
    '<path d="M28 53h40"/>',
  sapato:
    '<g transform="rotate(13 54 30)"><rect x="42" y="6" width="27" height="42" rx="3" fill="#5fdd9d"/>' +
    '<circle cx="55.5" cy="22" r="6.5" fill="#ffffff"/><path d="M55.5 18.5v7"/></g>' +
    sapato("#ff6b6b"),
  vassoura:
    brilho(15, 22, 6) +
    brilho(60, 12, 4) +
    '<path d="M6 88h84"/>' +
    '<path d="M20 46h44v42H20z" fill="#ffffff"/>' +
    '<path d="M10 50 42 20l32 30z" fill="#ff6b6b"/>' +
    '<rect x="35" y="62" width="14" height="26" rx="2" fill="#5cc8ff"/>' +
    '<g transform="rotate(14 78 56)"><rect x="75.5" y="20" width="5" height="44" rx="2.5" fill="#ffd23f"/>' +
    '<path d="M69 62h18l4 24H65z" fill="#ffd23f"/><path d="M72.5 70v16M78 70v16M83.5 70v16"/></g>',
  "onda-cortada":
    onda(52, "#5cc8ff") +
    onda(66, "#a8e1ff") +
    onda(80, "#5cc8ff") +
    '<path d="M48 44v48" stroke="#ff6b6b" stroke-width="4" stroke-dasharray="1 8"/>' +
    '<g transform="rotate(8 48 26)"><path d="M41 22 56 50M55 22 40 50" stroke-width="4.5"/>' +
    '<circle cx="37" cy="13" r="7.5" fill="#ff6b6b"/><circle cx="59" cy="13" r="7.5" fill="#ff6b6b"/>' +
    `<circle cx="48" cy="35.5" r="2.2" fill="${TINTA}" stroke="none"/></g>`,
  "nota-falsa":
    '<g transform="rotate(13 54 30)"><rect x="42" y="6" width="27" height="42" rx="3" fill="#e4e7d7"/>' +
    '<path d="M48 13l15 22M63 13 48 35" stroke="#ff6b6b" stroke-width="4.5"/></g>' +
    sapato("#b69cff"),
};

/** A cor de fundo do desenho de cada carta. */
const COR: Record<CartaId, string> = {
  lentilhas: "var(--amarelo)",
  louro: "var(--verde)",
  roma: "var(--rosa)",
  uvas: "var(--roxo)",
  ondas: "var(--amarelo)",
  ervas: "var(--verde)",
  espumante: "var(--rosa)",
  branco: "var(--azul)",
  sapato: "var(--amarelo)",
  vassoura: "var(--azul)",
  "onda-cortada": "var(--vermelho)",
  "nota-falsa": "var(--vermelho)",
};

/**
 * Uma carta do leilão. "grande" é a que está em leilão; "normal" vai nas grades (regras, minhas cartas);
 * "mini" é só o desenho com os pontos, para as listas.
 */
export function CartaDoLeilao({ id, tamanho = "normal" }: { id: CartaId; tamanho?: "grande" | "normal" | "mini" }) {
  const carta = cartaDoLeilao(id);
  const classes = ["carta-leilao", tamanho];
  if (carta.pontos < 0) classes.push("azar");
  return (
    <div className={classes.join(" ")} style={{ "--c": COR[id] } as CSSProperties}>
      {tamanho !== "mini" && <b className="nome">{carta.nome}</b>}
      <span className="arte">
        <svg
          viewBox="0 0 96 96"
          role="img"
          aria-label={tamanho === "mini" ? carta.nome : undefined}
          aria-hidden={tamanho === "mini" ? undefined : true}
          fill="none"
          stroke={TINTA}
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
          dangerouslySetInnerHTML={{ __html: ARTES[id] }}
        />
      </span>
      {/* Na miniatura só cabe o número. */}
      <span className="pontos">{tamanho === "mini" ? pontosDaCarta(carta.pontos).replace(/ .*/, "") : pontosDaCarta(carta.pontos)}</span>
    </div>
  );
}

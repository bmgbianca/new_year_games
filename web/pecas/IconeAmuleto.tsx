import type { AmuletoId } from "../../compartilhado/catalogo";

/* Os desenhos dos sete amuletos, tirados do protótipo. São textos fixos deste arquivo. */
const MIOLOS: Record<AmuletoId, string> = {
  roma:
    '<path d="M18.5 13.5 16.5 5.5l5 3.2L24 4.5l2.5 4.2 5-3.2-2 8z" fill="#ff6b6b"/>' +
    '<circle cx="24" cy="28" r="15.5" fill="#ff6b6b"/>' +
    '<circle cx="24" cy="28" r="10" fill="#fff1e6" stroke-width="2"/>' +
    '<g fill="#ff6b6b" stroke="none"><ellipse cx="24" cy="23" rx="2" ry="2.7"/>' +
    '<ellipse cx="19.5" cy="27" rx="2" ry="2.7"/><ellipse cx="28.5" cy="27" rx="2" ry="2.7"/>' +
    '<ellipse cx="21.5" cy="32.5" rx="2" ry="2.7"/><ellipse cx="26.5" cy="32.5" rx="2" ry="2.7"/></g>',
  uva:
    '<path d="M24 14V6"/><path d="M24 8c4-5 10-4 12-1-3 4-9 4-12 1z" fill="#5fdd9d"/>' +
    '<g fill="#b69cff"><circle cx="14" cy="20" r="6.2"/><circle cx="34" cy="20" r="6.2"/>' +
    '<circle cx="24" cy="20" r="6.2"/><circle cx="19" cy="30" r="6.2"/>' +
    '<circle cx="29" cy="30" r="6.2"/><circle cx="24" cy="40" r="6.2"/></g>',
  ondas:
    '<path d="M3 33c4-12 12-13 15-3 4-11 12-12 15-2 3-7 9-8 12-3v18H3z" fill="#5cc8ff"/>' +
    '<path d="M9 38.5c3-4 7-4 10 0s7 4 10 0 7-4 10 0" stroke="#ffffff"/>',
  "pe-direito":
    '<g fill="#ffd23f"><ellipse cx="26" cy="31" rx="10" ry="14.5" transform="rotate(8 26 31)"/>' +
    '<circle cx="13.5" cy="14.5" r="4.6"/><circle cx="21.5" cy="8.5" r="3.4"/>' +
    '<circle cx="28.5" cy="7.5" r="3"/><circle cx="34.5" cy="9.5" r="2.7"/>' +
    '<circle cx="39" cy="14" r="2.4"/></g>',
  "roupa-branca":
    '<path d="M17 7 7 12 3.5 22.5l8.5 3 2-4V43h20V21.5l2 4 8.5-3L41 12 31 7c-1.5 4.5-12.5 4.5-14 0z" fill="#ffffff"/>',
  louro:
    '<g transform="rotate(35 24 24)"><path d="M24 3c11 9 11 30 0 42C13 33 13 12 24 3z" fill="#5fdd9d"/>' +
    '<path d="M24 10v35M24 21l5-5M24 21l-5-5M24 30l6-6M24 30l-6-6"/></g>',
  lentilha:
    '<path d="M10 24c2-12 26-12 28 0z" fill="#ff9f43"/>' +
    '<path d="M5 24h38c0 11-8 19-19 19S5 35 5 24z" fill="#ffffff"/>' +
    '<g fill="#2a1f4d" stroke="none"><circle cx="18.5" cy="20" r="1.3"/>' +
    '<circle cx="24.5" cy="18" r="1.3"/><circle cx="30" cy="20.5" r="1.3"/></g>',
};

export function IconeAmuleto({ id }: { id: AmuletoId }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      fill="none"
      stroke="#2a1f4d"
      strokeWidth={2.6}
      strokeLinejoin="round"
      strokeLinecap="round"
      dangerouslySetInnerHTML={{ __html: MIOLOS[id] }}
    />
  );
}

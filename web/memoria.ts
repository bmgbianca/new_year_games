/* O que o celular guarda: a chave da festa (veio no QR code) e um identificador do aparelho.
   Os armazenamentos chegam por parâmetro para dar para testar sem navegador. */

export interface Guardas {
  /** Dura entre visitas (localStorage). */
  local: Storage;
  /** Dura enquanto a aba existir (sessionStorage). */
  aba: Storage;
}

const NOME_DE_APARELHO = /^[a-z0-9-]{1,16}$/i;

/** Em testes com várias abas no mesmo navegador, `s=<nome>` no link dá a cada aba uma memória própria. */
function chaveDeGuarda(base: string, g: Guardas): string {
  const aparelho = g.aba.getItem("virada.aparelho");
  return aparelho ? `${base}.${aparelho}` : base;
}

/** Lê a chave da festa do link (`#k=<chave>`) e guarda; sem chave no link, devolve a guardada. */
export function lerChave(endereco: { hash: string }, g: Guardas): string | null {
  const parametros = new URLSearchParams(endereco.hash.replace(/^#/, "").replaceAll("+", "%2B"));
  const aparelho = parametros.get("s");
  if (aparelho !== null && NOME_DE_APARELHO.test(aparelho)) g.aba.setItem("virada.aparelho", aparelho);
  const doLink = parametros.get("k");
  if (doLink) g.local.setItem(chaveDeGuarda("virada.chave", g), doLink);
  return g.local.getItem(chaveDeGuarda("virada.chave", g));
}

export function esquecerChave(g: Guardas): void {
  g.local.removeItem(chaveDeGuarda("virada.chave", g));
}

/** O identificador deste aparelho, criado na primeira visita. É o que liga o celular ao lugar da pessoa. */
export function sessaoDoAparelho(g: Guardas): string {
  const guarda = chaveDeGuarda("virada.sessao", g);
  const existente = g.local.getItem(guarda);
  if (existente) return existente;
  // getRandomValues funciona também fora de https (randomUUID não).
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nova = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  g.local.setItem(guarda, nova);
  return nova;
}

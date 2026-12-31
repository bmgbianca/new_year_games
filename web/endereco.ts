/* O endereço que vai no QR code da festa. */

/** O que interessa de window.location. */
interface Lugar {
  protocol: string;
  hostname: string;
  port: string;
}

/** O nome só vale neste computador (localhost e parecidos)? Um celular não chega por ele. */
export function ehEstaMaquina(hostname: string): boolean {
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * O link do QR code. Com a página aberta em localhost, troca o nome pelo IP do computador na rede
 * (na mesma porta), para os celulares no mesmo wifi conseguirem entrar; senão, repete o endereço aberto.
 */
export function enderecoDoQr(lugar: Lugar, ipDaRede: string | null, chave: string): string {
  const nome = ehEstaMaquina(lugar.hostname) && ipDaRede !== null ? ipDaRede : lugar.hostname;
  const porta = lugar.port === "" ? "" : `:${lugar.port}`;
  return `${lugar.protocol}//${nome}${porta}/#k=${encodeURIComponent(chave)}`;
}

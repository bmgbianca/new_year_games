/* O endereço deste computador na rede de casa: é por ele que os celulares no mesmo wifi entram. */

/** O que interessa de cada endereço listado por os.networkInterfaces(). */
interface Endereco {
  address: string;
  family: string | number;
  internal: boolean;
}

/** Quanto menor, mais cara de rede de casa: 192.168, depois 10, depois 172.16 a 172.31, depois o resto. */
function ordem(ip: string): number {
  const [a, b] = ip.split(".").map(Number) as [number, number];
  if (a === 192 && b === 168) return 0;
  if (a === 10) return 1;
  if (a === 172 && b >= 16 && b <= 31) return 2;
  return 3;
}

/** Escolhe o IPv4 pelo qual outro aparelho da rede chega aqui; sem rede, null. */
export function ipDaRede(interfaces: Record<string, Endereco[] | undefined>): string | null {
  const candidatos = Object.values(interfaces)
    .flatMap((lista) => lista ?? [])
    .filter((e) => (e.family === "IPv4" || e.family === 4) && !e.internal)
    .map((e) => e.address)
    // 169.254.x.x é o endereço de quando o roteador não respondeu: ninguém chega por ele.
    .filter((ip) => !ip.startsWith("169.254."));
  candidatos.sort((x, y) => ordem(x) - ordem(y));
  return candidatos[0] ?? null;
}

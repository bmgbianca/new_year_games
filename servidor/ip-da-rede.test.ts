import { expect, test } from "vitest";
import { ipDaRede } from "./ip-da-rede";

const v4 = (address: string, internal = false) => ({ address, family: "IPv4", internal });
const v6 = (address: string, internal = false) => ({ address, family: "IPv6", internal });

test("o endereço do wifi de casa, e não o da própria máquina", () => {
  expect(ipDaRede({ lo0: [v4("127.0.0.1", true), v6("::1", true)], en0: [v6("fe80::1"), v4("192.168.68.58")] })).toBe("192.168.68.58");
});

test("sem rede nenhuma, não há endereço", () => {
  expect(ipDaRede({})).toBeNull();
  expect(ipDaRede({ lo0: [v4("127.0.0.1", true)], en0: undefined })).toBeNull();
  expect(ipDaRede({ en0: [v6("fe80::1")] })).toBeNull();
});

test("endereço de quando o roteador não respondeu (169.254) não serve", () => {
  expect(ipDaRede({ en0: [v4("169.254.10.20")] })).toBeNull();
});

test("entre vários, prefere o de rede de casa: 192.168, depois 10, depois 172.16 a 172.31, depois qualquer outro", () => {
  const vpn = [v4("100.64.0.7")];
  expect(ipDaRede({ utun3: vpn, en1: [v4("10.0.0.5")], en0: [v4("192.168.0.12")] })).toBe("192.168.0.12");
  expect(ipDaRede({ utun3: vpn, bridge0: [v4("172.20.1.1")], en1: [v4("10.0.0.5")] })).toBe("10.0.0.5");
  expect(ipDaRede({ utun3: vpn, bridge0: [v4("172.20.1.1")] })).toBe("172.20.1.1");
  expect(ipDaRede({ utun3: vpn, en5: [v4("172.40.1.1")] })).toBe("100.64.0.7");
});

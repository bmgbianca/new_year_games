import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Compara dois textos sem revelar, pelo tempo de resposta, onde eles diferem. */
export function iguais(a: unknown, b: string): boolean {
  if (typeof a !== "string") return false;
  const resumo = (texto: string) => createHash("sha256").update(texto).digest();
  return timingSafeEqual(resumo(a), resumo(b));
}

/** O valor do cookie da festa: deriva da chave, mas não a revela. */
export function passeDaFesta(chave: string): string {
  return createHmac("sha256", chave).update("virada-2027/fotos").digest("hex");
}

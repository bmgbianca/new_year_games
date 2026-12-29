export interface Ambiente {
  porta: number;
  chave: string;
  pastaDeDados: string;
  producao: boolean;
}

/** Lê a configuração das variáveis de ambiente. Lança um erro claro quando algo essencial falta. */
export function lerAmbiente(env: Record<string, string | undefined>): Ambiente {
  const producao = env.NODE_ENV === "production";
  const porta = Number(env.PORT ?? 3000);
  if (!Number.isInteger(porta) || porta < 0 || porta > 65535) {
    throw new Error(`PORT precisa ser um número de porta; recebi "${env.PORT}".`);
  }
  const chave = (env.CHAVE_DA_FESTA ?? "").trim();
  if (producao && (chave === "" || chave === "dev")) {
    throw new Error("Em produção, defina CHAVE_DA_FESTA com um valor secreto (não vazio e diferente de \"dev\").");
  }
  return {
    porta,
    chave: chave === "" ? "dev" : chave,
    pastaDeDados: env.PASTA_DE_DADOS ?? "./dados",
    producao,
  };
}

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import express from "express";
import { NOME_DE_FOTO } from "./nome-de-foto";
import { iguais, passeDaFesta } from "./segredo";

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;

function cookie(cabecalho: string | undefined, nome: string): string | null {
  for (const parte of (cabecalho ?? "").split(";")) {
    const [chave, ...valor] = parte.trim().split("=");
    if (chave === nome) return valor.join("=");
  }
  return null;
}

/** A parte HTTP: saúde, troca da chave por cookie, fotos protegidas e as telas. Nada é indexável. */
export function criarApp(o: {
  chave: string;
  pastaFotos: string;
  /** As imagens das perguntas do quiz (quiz/imagens). */
  pastaImagensDoQuiz: string;
  pastaWeb: string | null;
  producao?: boolean;
  /** O IP deste computador na rede de casa, para o QR code de quem abriu a página em localhost. */
  ipDaRede?: () => string | null;
}): express.Express {
  const app = express();
  app.disable("x-powered-by");
  if (o.producao) app.set("trust proxy", 1);
  const passe = passeDaFesta(o.chave);

  app.use((_pedido, resposta, seguir) => {
    resposta.setHeader("X-Robots-Tag", "noindex");
    seguir();
  });

  app.get("/saude", (_pedido, resposta) => {
    resposta.type("text/plain").send("ok");
  });

  app.get("/robots.txt", (_pedido, resposta) => {
    resposta.type("text/plain").send("User-agent: *\nDisallow: /\n");
  });

  app.post("/api/chave", express.json({ limit: "1kb" }), (pedido, resposta) => {
    const corpo: unknown = pedido.body;
    const chave = typeof corpo === "object" && corpo !== null ? (corpo as Record<string, unknown>).chave : undefined;
    if (!iguais(chave, o.chave)) {
      resposta.status(401).end();
      return;
    }
    resposta
      .cookie("festa", passe, {
        httpOnly: true,
        sameSite: "lax",
        secure: o.producao === true,
        maxAge: SETE_DIAS,
        path: "/",
      })
      .status(204)
      .end();
  });

  // Só para quem já está na festa: por onde os celulares do mesmo wifi chegam a este computador.
  app.get("/api/ip-da-rede", (pedido, resposta) => {
    resposta.setHeader("Vary", "Cookie");
    resposta.setHeader("Cache-Control", "no-store");
    if (!iguais(cookie(pedido.headers.cookie, "festa"), passe)) {
      resposta.status(401).end();
      return;
    }
    resposta.json({ ip: o.ipDaRede?.() ?? null });
  });

  /** Uma pasta de imagens que só abre para quem tem o cookie da festa. */
  function pastaProtegida(rota: string, pasta: string): void {
    app.get(`${rota}/:arquivo`, (pedido, resposta) => {
      // Um rosto nunca pode ficar guardado num cache do caminho e sair para quem não tem o cookie.
      resposta.setHeader("Vary", "Cookie");
      resposta.setHeader("Cache-Control", "no-store");
      if (!iguais(cookie(pedido.headers.cookie, "festa"), passe)) {
        resposta.status(401).end();
        return;
      }
      const nome = pedido.params.arquivo;
      if (!NOME_DE_FOTO.test(nome)) {
        resposta.status(404).end();
        return;
      }
      const envio = {
        root: resolve(pasta),
        cacheControl: false,
        headers: { "Cache-Control": "private, max-age=3600" },
      };
      resposta.sendFile(nome, envio, (erro) => {
        if (erro && !resposta.headersSent) resposta.status(404).end();
      });
    });
  }
  pastaProtegida("/fotos", o.pastaFotos);
  pastaProtegida("/quiz-imagens", o.pastaImagensDoQuiz);

  const pastaWeb = o.pastaWeb === null ? null : resolve(o.pastaWeb);
  if (pastaWeb !== null && existsSync(join(pastaWeb, "index.html"))) {
    app.use(express.static(pastaWeb, { index: false, maxAge: "1h" }));
    app.use((pedido, resposta, seguir) => {
      if (pedido.method !== "GET") return seguir();
      resposta.setHeader("Cache-Control", "no-cache");
      resposta.sendFile("index.html", { root: pastaWeb });
    });
  }

  app.use((_pedido, resposta) => {
    resposta.status(404).end();
  });

  // Corpo ilegível, por exemplo: responde sem derrubar nada nem despejar detalhes.
  app.use((erro: unknown, _pedido: express.Request, resposta: express.Response, _seguir: express.NextFunction) => {
    const status = (erro as { status?: number } | null)?.status;
    resposta.status(typeof status === "number" && status >= 400 && status < 500 ? status : 500).end();
  });

  return app;
}

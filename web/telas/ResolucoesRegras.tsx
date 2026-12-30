import { useEffect, type CSSProperties } from "react";
import { RESOLUCOES_POR_PESSOA } from "../../compartilhado/resolucoes";
import { Marca } from "../pecas/Marca";
import { comArtigo } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

const POR_EXTENSO: Record<number, string> = { 2: "duas", 3: "três", 4: "quatro", 5: "cinco" };
const TANTAS = POR_EXTENSO[RESOLUCOES_POR_PESSOA] ?? String(RESOLUCOES_POR_PESSOA);

/** As três etapas, na ordem em que acontecem. */
const ETAPAS = [
  {
    cor: "var(--amarelo)",
    titulo: "Escreva",
    texto: `Você escreve ${TANTAS} resoluções suas para 2027, sem assinar. Vale disfarçar o estilo.`,
  },
  {
    cor: "var(--rosa)",
    titulo: "Adivinhe",
    texto: `Tudo é misturado e você recebe ${TANTAS} resoluções de outras pessoas, nunca as suas. Para cada uma, aposte em quem escreveu.`,
  },
  {
    cor: "var(--verde)",
    titulo: "Revelação",
    texto: "As resoluções aparecem uma a uma para todo mundo, com a aposta de quem recebeu. Aí descobrimos de quem era.",
  },
];

/** A primeira tela de "De quem é a resolução?": as regras, antes de qualquer coisa. */
export function ResolucoesRegras({ estado, agir, aoVoltar }: Pick<PropsDeTela, "estado" | "agir"> & { aoVoltar(): void }) {
  const eu = euNaFesta(estado);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  useEffect(() => {
    window.scrollTo(0, 0);
    return () => window.scrollTo(0, 0);
  }, []);

  return (
    <main className="tela regras" style={{ "--cor": "var(--roxo)" } as CSSProperties}>
      <div className="topo">
        <Marca tamanho="pequena" />
        <button type="button" className="botao-leve" onClick={aoVoltar}>
          Voltar
        </button>
      </div>

      <div className="capa">
        <span className="icone" aria-hidden="true">
          ✍️
        </span>
        <h2>De quem é a resolução?</h2>
      </div>
      <p className="chamada">
        Cada um escreve as suas promessas para 2027. Depois elas se misturam, e você tenta descobrir quem escreveu as
        que caíram na sua mão.
      </p>

      <h3>Como funciona</h3>
      <ol className="tipos">
        {ETAPAS.map((e, i) => (
          <li key={e.titulo} style={{ "--c": e.cor } as CSSProperties}>
            <span className="num" aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <b>{e.titulo}</b>
              <span className="texto">{e.texto}</span>
            </span>
          </li>
        ))}
      </ol>

      <h3>Quem ganha</h3>
      <ul className="passos">
        <li>
          Cada aposta certa vale <b>1 ponto</b>. Ganha quem acertar mais.
        </li>
        <li>Deu empate em primeiro lugar? Quem empatou divide os pontos da brincadeira.</li>
      </ul>

      {eu?.conduz ? (
        <div className="empurra">
          <button type="button" className="botao" onClick={() => void agir({ tipo: "resolucoesComecar" })}>
            Começar a brincadeira
          </button>
        </div>
      ) : (
        <>
          <p className="nota">
            Quem começa a brincadeira é {quemConduz ? comArtigo(quemConduz) : "quem conduz"}. A tela de escrever
            aparece aqui para todo mundo ao mesmo tempo.
          </p>
          <div className="empurra">
            <button type="button" className="botao" onClick={aoVoltar}>
              Entendi
            </button>
          </div>
        </>
      )}
    </main>
  );
}

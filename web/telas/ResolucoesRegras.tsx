import { useEffect, type CSSProperties } from "react";
import { DESEJOS_POR_PESSOA, RESOLUCOES_POR_PESSOA, TEMPO_POR_VOTACAO_MS } from "../../compartilhado/resolucoes";
import { Marca } from "../pecas/Marca";
import { comArtigo } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

const SEGUNDOS = TEMPO_POR_VOTACAO_MS / 1000;

/** As três etapas, na ordem em que acontecem. */
const ETAPAS = [
  {
    cor: "var(--amarelo)",
    titulo: "Escreva",
    texto: `São três perguntas: ${RESOLUCOES_POR_PESSOA} resoluções, ${DESEJOS_POR_PESSOA} desejos e 1 palavra regente para 2027. Ninguém assina. Não tem tempo marcado, mas não demore!`,
  },
  {
    cor: "var(--rosa)",
    titulo: "Vote",
    texto: `As respostas aparecem uma a uma para todo mundo: primeiro as resoluções, depois os desejos e, por fim, as palavras. Você tem ${SEGUNDOS} segundos para tocar em quem acha que escreveu.`,
  },
  {
    cor: "var(--verde)",
    titulo: "Revelação",
    texto: `Quando todos votam, ou quando os ${SEGUNDOS} segundos acabam, aparece quem escreveu de verdade.`,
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
        Cada um escreve as suas resoluções, os seus desejos e a sua palavra para 2027. Depois, todo mundo tenta
        descobrir quem escreveu o quê.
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
          Cada voto certo vale <b>1 ponto</b>. Ganha quem acertar mais.
        </li>
        <li>No que você mesmo escreveu, você não vota: é só disfarçar.</li>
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

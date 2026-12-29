import { useEffect, type CSSProperties } from "react";
import { LIMITE_COM_EMPATE, OPCOES_POR_LACUNA, PERGUNTAS_DO_QUIZ } from "../../compartilhado/quiz";
import { Marca } from "../pecas/Marca";
import { comArtigo } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

const POR_EXTENSO: Record<number, string> = { 2: "duas", 3: "três", 4: "quatro" };

/** Os três jeitos de responder, na ordem em que as regras apresentam. */
const TIPOS = [
  { cor: "var(--amarelo)", titulo: "Em que mês foi?", texto: "Você escolhe o mês em que aquilo aconteceu." },
  { cor: "var(--rosa)", titulo: "Qual é a resposta?", texto: "Você lê a pergunta e digita a resposta." },
  {
    cor: "var(--verde)",
    titulo: "Complete a frase",
    texto: `A frase vem com uma lacuna e ${POR_EXTENSO[OPCOES_POR_LACUNA] ?? OPCOES_POR_LACUNA} opções. Você escolhe a certa.`,
  },
];

/** A primeira tela da Retrospectiva 2026: as regras, antes de qualquer pergunta. */
export function QuizRegras({ estado, agir, aoVoltar }: Pick<PropsDeTela, "estado" | "agir"> & { aoVoltar(): void }) {
  const eu = euNaFesta(estado);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  // O hub é uma página comprida: as regras começam do alto, e a volta também.
  useEffect(() => {
    window.scrollTo(0, 0);
    return () => window.scrollTo(0, 0);
  }, []);

  return (
    <main className="tela regras" style={{ "--cor": "var(--azul)" } as CSSProperties}>
      <div className="topo">
        <Marca tamanho="pequena" />
        <button type="button" className="botao-leve" onClick={aoVoltar}>
          Voltar
        </button>
      </div>

      <div className="capa">
        <span className="icone" aria-hidden="true">
          🗓️
        </span>
        <h2>Retrospectiva 2026</h2>
      </div>
      <p className="chamada">
        Quem lembra melhor do ano que passou? As perguntas são sobre o que rolou em 2026: política, fatos históricos,
        entretenimento e mais um pouco de tudo.
      </p>

      <h3>Três jeitos de responder</h3>
      <ol className="tipos">
        {TIPOS.map((t, i) => (
          <li key={t.titulo} style={{ "--c": t.cor } as CSSProperties}>
            <span className="num" aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <b>{t.titulo}</b>
              <span className="texto">{t.texto}</span>
            </span>
          </li>
        ))}
      </ol>

      <h3>Quem ganha</h3>
      <ul className="passos">
        <li>
          São <b>{PERGUNTAS_DO_QUIZ} perguntas</b>. Ganha quem acertar mais.
        </li>
        <li>
          Deu empate em primeiro lugar? As perguntas continuam, uma de cada vez, até alguém passar à frente.
        </li>
        <li>
          O limite são <b>{LIMITE_COM_EMPATE} perguntas</b>. Se o empate chegar até lá, quem estiver em primeiro lugar
          divide os pontos da brincadeira.
        </li>
      </ul>

      {eu?.conduz ? (
        <div className="empurra">
          <button type="button" className="botao" onClick={() => void agir({ tipo: "quizComecar" })}>
            Começar a brincadeira
          </button>
        </div>
      ) : (
        <>
          <p className="nota">
            Quem começa a brincadeira é {quemConduz ? comArtigo(quemConduz) : "quem conduz"}. A primeira pergunta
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

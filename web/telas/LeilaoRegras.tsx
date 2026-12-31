import { useEffect, type CSSProperties } from "react";
import { CARTAS, MINIMO_DE_JOGADORES, PASSO_DO_LANCE, SALDO_INICIAL, TEMPO_POR_LANCE_MS, cartasParaApresentar } from "../../compartilhado/leilao";
import { CartaDoLeilao } from "../pecas/CartaDoLeilao";
import { Marca } from "../pecas/Marca";
import { comArtigo, reais } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

const SEGUNDOS = TEMPO_POR_LANCE_MS / 1000;

/** As etapas de cada carta, na ordem em que acontecem. */
const ETAPAS = [
  {
    cor: "var(--amarelo)",
    titulo: "Uma carta por vez",
    texto: "O app sorteia a carta que vai a leilão. Ninguém sabe qual será a próxima.",
  },
  {
    cor: "var(--rosa)",
    titulo: "Lance secreto",
    texto: `Você tem ${SEGUNDOS} segundos para oferecer de ${reais(0)} até o que tiver de saldo, sempre de ${PASSO_DO_LANCE} em ${PASSO_DO_LANCE}. Ninguém vê o seu lance.`,
  },
  {
    cor: "var(--verde)",
    titulo: "Quem levou",
    texto: "Os lances aparecem. O maior leva a carta, e o valor sai do saldo de quem levou. Os outros não pagam nada.",
  },
  {
    cor: "var(--vermelho)",
    titulo: "Cartas de azar",
    texto:
      "Nas duas cartas “Ops” é ao contrário: o lance é para NÃO ficar com a carta. O menor lance fica com ela e perde pontos, sem pagar. Todos os outros pagam o que ofereceram.",
  },
];

/** A primeira tela do Leilão da Sorte: as regras e as doze cartas, antes de qualquer lance. */
export function LeilaoRegras({ estado, agir, aoVoltar }: Pick<PropsDeTela, "estado" | "agir"> & { aoVoltar(): void }) {
  const eu = euNaFesta(estado);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const prontas = estado.pessoas.filter((p) => p.pronta).length;
  useEffect(() => {
    window.scrollTo(0, 0);
    return () => window.scrollTo(0, 0);
  }, []);

  return (
    <main className="tela regras leilao-regras" style={{ "--cor": "var(--laranja)" } as CSSProperties}>
      <div className="topo">
        <Marca tamanho="pequena" />
        <button type="button" className="botao-leve" onClick={aoVoltar}>
          Voltar
        </button>
      </div>

      <div className="capa">
        <span className="icone" aria-hidden="true">
          💰
        </span>
        <h2>Leilão da Sorte</h2>
      </div>
      <p className="chamada">
        Doze cartas com simpatias de Ano Novo vão a leilão, uma de cada vez. Todo mundo começa com{" "}
        <b>{reais(SALDO_INICIAL)}</b> de mentirinha e disputa as cartas com lances secretos.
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

      <h3>As {CARTAS.length} cartas</h3>
      <ul className="baralho">
        {cartasParaApresentar().map((c) => (
          <li key={c.id}>
            <CartaDoLeilao id={c.id} />
          </li>
        ))}
      </ul>

      <h3>Quem ganha</h3>
      <ul className="passos">
        <li>
          Depois das {CARTAS.length} cartas, quem tiver <b>menos dinheiro</b> está fora, por ser o mais pobre da virada,
          tenha os pontos que tiver.
        </li>
        <li>
          Entre os outros, ganha quem somar <b>mais pontos</b> nas cartas.
        </li>
        <li>
          Seu saldo e suas cartas só aparecem no seu celular. Dos outros, você vê apenas quantas cartas cada um tem,
          nunca quais. Preste atenção nas cartas que já saíram: ninguém vai lembrar você.
        </li>
        <li>
          Empate no lance? Quem não empatou já fica sabendo que não levou a carta, e só os empatados voltam a dar lance,
          a partir do valor do empate, até desempatar. Se ninguém aumentar, o sorteio decide.
        </li>
        <li>Quem não dá lance a tempo fica com lance zero.</li>
      </ul>

      {eu?.conduz ? (
        <div className="empurra">
          <button
            type="button"
            className="botao"
            disabled={prontas < MINIMO_DE_JOGADORES}
            onClick={() => void agir({ tipo: "leilaoComecar" })}
          >
            Começar o leilão
          </button>
        </div>
      ) : (
        <>
          <p className="nota">
            Quem começa a brincadeira é {quemConduz ? comArtigo(quemConduz) : "quem conduz"}. A primeira carta aparece
            aqui para todo mundo ao mesmo tempo.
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

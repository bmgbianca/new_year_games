import { useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import type { PessoaPublica } from "../../compartilhado/tipos";
import { Escolha } from "../pecas/Escolha";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { comArtigo, comArtigoNoInicio, souFulano } from "../textos";
import { comTransicao, VIAJANTE } from "../transicao";
import type { PropsDeTela } from "./tipos";

function Foto({ pessoa, estilo }: { pessoa: PessoaPublica; estilo?: CSSProperties }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <span className="foto" style={estilo}>
      {pessoa.foto !== null && !falhou ? (
        <img src={`/fotos/${pessoa.foto}`} alt="" onError={() => setFalhou(true)} />
      ) : (
        pessoa.nome.charAt(0)
      )}
    </span>
  );
}

/** Primeira tela: cada pessoa toca na própria foto e confirma que é ela. */
export function Quem({ estado, agir, mudarLocal }: PropsDeTela) {
  const [tocada, setTocada] = useState<string | null>(null);
  /** A foto da grade que "viaja" até o centro (e de volta) na animação. */
  const [viajante, setViajante] = useState<string | null>(null);
  /** A foto de quem já entrou em outro aparelho: tocar nela só explica por que não dá para escolher. */
  const [ocupada, setOcupada] = useState<string | null>(null);
  // Se outra pessoa entrou no lugar enquanto eu olhava, a seleção deixa de valer.
  const escolhida = estado.pessoas.find((p) => p.id === tocada && !p.entrou) ?? null;
  const jaEntrou = estado.pessoas.find((p) => p.id === ocupada) ?? null;

  function escolher(pessoa: string): void {
    flushSync(() => setViajante(pessoa));
    void comTransicao(() => setTocada(pessoa));
  }

  function voltarAsFotos(): void {
    void comTransicao(() => setTocada(null)).then(() => setViajante(null));
  }

  function entrar(pessoa: string): void {
    mudarLocal({ passo: "amuleto", editando: false });
    void agir({ tipo: "entrar", pessoa });
  }

  return (
    <main className="tela tela-quem">
      <span className="selo">Nossa festa de Réveillon</span>
      <Marca tamanho="grande" />

      <h2 className="titulo centro" id="rotulo-quem">
        Quem é você?
      </h2>

      {escolhida === null ? (
        <>
          <p className="subtitulo centro">Toque na sua foto.</p>
          <div className="rostos" role="group" aria-labelledby="rotulo-quem">
            {estado.pessoas.map((p) => (
              <button
                key={p.id}
                type="button"
                className={p.entrou ? "rosto ocupado" : "rosto"}
                onClick={() => (p.entrou ? setOcupada(p.id) : escolher(p.id))}
              >
                <Foto pessoa={p} estilo={p.id === viajante ? VIAJANTE : undefined} />
                <span>{p.nome}</span>
                {p.entrou && <span className="ja">já entrou</span>}
              </button>
            ))}
          </div>
          <div className="empurra">
            <button type="button" className="botao" disabled>
              Continuar
            </button>
          </div>
        </>
      ) : (
        <>
          <Escolha nome={escolhida.nome}>
            <Foto pessoa={escolhida} />
          </Escolha>
          <div className="empurra dupla">
            <button type="button" className="botao" onClick={() => entrar(escolhida.id)}>
              {souFulano(escolhida)}
            </button>
            <button type="button" className="botao-leve largo" onClick={voltarAsFotos}>
              Escolher outro jogador
            </button>
          </div>
        </>
      )}

      <Folha aberta={jaEntrou !== null} aoFechar={() => setOcupada(null)} rotulo="Este jogador já entrou">
        {jaEntrou && (
          <>
            <h3>{comArtigoNoInicio(jaEntrou)} já entrou</h3>
            <p>
              Cada jogador fica em um celular só. Para entrar como {comArtigo(jaEntrou)} aqui, primeiro é preciso sair
              no outro celular, em “Sair e voltar às fotos”.
            </p>
            <button type="button" className="botao" onClick={() => setOcupada(null)}>
              Entendi
            </button>
          </>
        )}
      </Folha>
    </main>
  );
}

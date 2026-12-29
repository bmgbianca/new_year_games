import { useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import type { PessoaPublica } from "../../compartilhado/tipos";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { comArtigoNoInicio, souFulano } from "../textos";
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

/** O navegador sabe animar a passagem de uma tela para a outra (a foto "viaja" e cresce)? */
function sabeTransitar(): boolean {
  return "startViewTransition" in document && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Faz a mudança com a animação do navegador, quando ele tem; sem ela, muda na hora. */
function comTransicao(mudar: () => void): Promise<void> {
  if (!sabeTransitar()) {
    mudar();
    return Promise.resolve();
  }
  return document
    .startViewTransition(() => flushSync(mudar))
    .finished.then(
      () => undefined,
      () => undefined,
    );
}

/** Primeira tela: cada pessoa toca na própria foto e confirma que é ela. */
export function Quem({ estado, agir, mudarLocal }: PropsDeTela) {
  const [tocada, setTocada] = useState<string | null>(null);
  /** A foto da grade que "viaja" até o centro (e de volta) na animação. */
  const [viajante, setViajante] = useState<string | null>(null);
  const [assumindo, setAssumindo] = useState<string | null>(null);
  // Se outra pessoa entrou no lugar enquanto eu olhava, a seleção deixa de valer.
  const escolhida = estado.pessoas.find((p) => p.id === tocada && !p.entrou) ?? null;
  const paraAssumir = estado.pessoas.find((p) => p.id === assumindo) ?? null;

  function escolher(pessoa: string): void {
    flushSync(() => setViajante(pessoa));
    void comTransicao(() => setTocada(pessoa));
  }

  function voltarAsFotos(): void {
    void comTransicao(() => setTocada(null)).then(() => setViajante(null));
  }

  function entrar(pessoa: string, assumir: boolean): void {
    mudarLocal({ passo: "amuleto", editando: false });
    void agir(assumir ? { tipo: "entrar", pessoa, assumir: true } : { tipo: "entrar", pessoa });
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
                onClick={() => (p.entrou ? setAssumindo(p.id) : escolher(p.id))}
              >
                <Foto pessoa={p} estilo={p.id === viajante ? { viewTransitionName: "escolhida" } : undefined} />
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
          <div className={sabeTransitar() ? "escolha" : "escolha crescer"} role="status">
            <Foto pessoa={escolhida} />
            <span>{escolhida.nome}</span>
          </div>
          <div className="empurra dupla">
            <button type="button" className="botao" onClick={() => entrar(escolhida.id, false)}>
              {souFulano(escolhida)}
            </button>
            <button type="button" className="botao-leve largo" onClick={voltarAsFotos}>
              Escolher outra foto
            </button>
          </div>
        </>
      )}

      <Folha aberta={paraAssumir !== null} aoFechar={() => setAssumindo(null)} rotulo="Confirmar quem é você">
        {paraAssumir && (
          <>
            <h3>É você?</h3>
            <p>{comArtigoNoInicio(paraAssumir)} já entrou em outro aparelho. É você?</p>
            <div className="acoes">
              <button
                type="button"
                className="botao"
                onClick={() => {
                  setAssumindo(null);
                  entrar(paraAssumir.id, true);
                }}
              >
                Sou eu
              </button>
              <button type="button" className="botao-leve largo" onClick={() => setAssumindo(null)}>
                Não
              </button>
            </div>
          </>
        )}
      </Folha>
    </main>
  );
}

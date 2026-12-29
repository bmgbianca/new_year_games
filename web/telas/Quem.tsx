import { useState } from "react";
import type { PessoaPublica } from "../../compartilhado/tipos";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import type { PropsDeTela } from "./tipos";

function Foto({ pessoa }: { pessoa: PessoaPublica }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <span className="foto">
      {pessoa.foto !== null && !falhou ? (
        <img src={`/fotos/${pessoa.foto}`} alt="" onError={() => setFalhou(true)} />
      ) : (
        pessoa.nome.charAt(0)
      )}
    </span>
  );
}

/** Primeira tela: cada pessoa toca na própria foto. */
export function Quem({ estado, agir, mudarLocal }: PropsDeTela) {
  const [tocada, setTocada] = useState<string | null>(null);
  const [assumindo, setAssumindo] = useState<string | null>(null);
  // Se outra pessoa entrou no lugar enquanto eu olhava, a seleção deixa de valer.
  const escolhida = estado.pessoas.find((p) => p.id === tocada && !p.entrou) ?? null;
  const paraAssumir = estado.pessoas.find((p) => p.id === assumindo) ?? null;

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
      <p className="subtitulo centro">Toque na sua foto.</p>
      <div className="rostos" role="group" aria-labelledby="rotulo-quem">
        {estado.pessoas.map((p) => (
          <button
            key={p.id}
            type="button"
            className={p.entrou ? "rosto ocupado" : "rosto"}
            aria-pressed={escolhida?.id === p.id}
            onClick={() => (p.entrou ? setAssumindo(p.id) : setTocada(p.id))}
          >
            <Foto pessoa={p} />
            <span>{p.nome}</span>
            {p.entrou && <span className="ja">já entrou</span>}
          </button>
        ))}
      </div>

      <div className="empurra">
        <button
          type="button"
          className="botao"
          disabled={escolhida === null}
          onClick={() => escolhida && entrar(escolhida.id, false)}
        >
          {escolhida ? `Sou ${escolhida.nome}!` : "Continuar"}
        </button>
      </div>

      <Folha aberta={paraAssumir !== null} aoFechar={() => setAssumindo(null)} rotulo="Confirmar quem é você">
        {paraAssumir && (
          <>
            <h3>É você?</h3>
            <p>{paraAssumir.nome} já entrou em outro aparelho. É você?</p>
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

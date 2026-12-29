import { useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { CORES, type CorId } from "../../compartilhado/catalogo";
import { Avatar } from "../pecas/Avatar";
import { Escolha } from "../pecas/Escolha";
import { Marca } from "../pecas/Marca";
import { comTransicao, VIAJANTE } from "../transicao";
import { euNaFesta, type PropsDeTela } from "./tipos";

/** Terceira tela: a cor do que a pessoa quer atrair para 2027. Pode repetir. */
export function Cor({ estado, agir, local, mudarLocal }: PropsDeTela) {
  const comecou = euNaFesta(estado);
  /** A grade com as nove, ou a escolhida grande no centro. Quem volta para trocar o avatar começa na grade. */
  const [naGrade, setNaGrade] = useState(
    comecou === undefined || comecou.cor === null || (comecou.pronta && local.editando),
  );
  const [tocada, setTocada] = useState<CorId | null>(null);
  /** A cor da grade que "viaja" até o centro (e de volta) na animação. */
  const [viajante, setViajante] = useState<CorId | null>(null);
  const eu = euNaFesta(estado);
  if (eu === undefined) return null;
  const editando = eu.pronta && local.editando;
  const minha = CORES.find((c) => c.id === eu.cor);
  const escolhida = naGrade ? undefined : CORES.find((c) => c.id === (tocada ?? eu.cor));

  async function escolher(cor: CorId): Promise<void> {
    flushSync(() => setViajante(cor));
    const resposta = await agir({ tipo: "escolherCor", cor });
    if (!resposta.ok) return setViajante(null);
    await comTransicao(() => {
      setTocada(cor);
      setNaGrade(false);
    });
  }

  function escolherOutra(): void {
    flushSync(() => setViajante(escolhida?.id ?? null));
    void comTransicao(() => setNaGrade(true)).then(() => setViajante(null));
  }

  async function concluir(): Promise<void> {
    if (editando) return mudarLocal({ editando: false });
    const resposta = await agir({ tipo: "confirmar" });
    if (!resposta.ok && resposta.motivo === "avatar-incompleto") mudarLocal({ passo: "amuleto" });
  }

  return (
    <main className="tela">
      <div className="topo">
        <Marca tamanho="pequena" />
        <button type="button" className="botao-leve" onClick={() => mudarLocal({ passo: "amuleto" })}>
          Voltar
        </button>
      </div>

      {escolhida === undefined ? (
        <>
          <Avatar amuleto={eu.amuleto} cor={eu.cor} tamanho="grande" />
          <h2 className="titulo centro" id="rotulo-cor">
            Escolha sua cor
          </h2>
          <p className="subtitulo centro">O que você quer atrair para 2027?</p>
          <div className="cores" role="group" aria-labelledby="rotulo-cor">
            {CORES.map((c) => (
              <button
                key={c.id}
                type="button"
                className="cor"
                style={{ "--c": c.hex, "--t": c.texto, ...(c.id === viajante ? VIAJANTE : {}) } as CSSProperties}
                aria-label={`${c.nome}, para atrair ${c.desejo}`}
                aria-pressed={eu.cor === c.id}
                onClick={() => void escolher(c.id)}
              />
            ))}
          </div>
          <div className="desejo" aria-live="polite">
            {minha ? (
              <>
                <b>{minha.nome}</b> para atrair {minha.desejo}
              </>
            ) : (
              "Cada cor atrai um desejo."
            )}
          </div>

          <div className="empurra">
            <button type="button" className="botao" disabled={eu.cor === null} onClick={() => void concluir()}>
              {editando ? "Pronto" : "Entrar na festa"}
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="titulo centro">Sua cor</h2>
          <Escolha nome={escolhida.nome} detalhe={`para atrair ${escolhida.desejo}`}>
            <Avatar amuleto={eu.amuleto} cor={escolhida.id} tamanho="grande" />
          </Escolha>
          <div className="empurra dupla">
            <button type="button" className="botao" onClick={() => void concluir()}>
              {editando ? "Pronto" : "Entrar na festa"}
            </button>
            <button type="button" className="botao-leve largo" onClick={escolherOutra}>
              Escolher outra cor
            </button>
          </div>
        </>
      )}
    </main>
  );
}

import { useState } from "react";
import { flushSync } from "react-dom";
import { AMULETOS, type AmuletoId } from "../../compartilhado/catalogo";
import { Avatar } from "../pecas/Avatar";
import { Escolha } from "../pecas/Escolha";
import { Folha } from "../pecas/Folha";
import { IconeAmuleto } from "../pecas/IconeAmuleto";
import { Marca } from "../pecas/Marca";
import { euNaFesta, type PropsDeTela } from "./tipos";
import { comArtigo, deFulano } from "../textos";
import { comTransicao, VIAJANTE } from "../transicao";

/** Segunda tela: o amuleto, que é de uma pessoa só. */
export function Amuleto({ estado, agir, local, mudarLocal }: PropsDeTela) {
  const [saindo, setSaindo] = useState(false);
  const comecou = euNaFesta(estado);
  /** A grade com os sete, ou o escolhido grande no centro. Quem volta para trocar o avatar começa na grade. */
  const [naGrade, setNaGrade] = useState(
    comecou === undefined || comecou.amuleto === null || (comecou.pronta && local.editando),
  );
  const [tocado, setTocado] = useState<AmuletoId | null>(null);
  /** O amuleto da grade que "viaja" até o centro (e de volta) na animação. */
  const [viajante, setViajante] = useState<AmuletoId | null>(null);
  const eu = euNaFesta(estado);
  if (eu === undefined) return null;
  const editando = eu.pronta && local.editando;
  const escolhido = naGrade ? undefined : AMULETOS.find((a) => a.id === (tocado ?? eu.amuleto));

  async function escolher(amuleto: AmuletoId): Promise<void> {
    flushSync(() => setViajante(amuleto));
    const resposta = await agir({ tipo: "escolherAmuleto", amuleto });
    if (!resposta.ok) return setViajante(null); // outra pessoa pegou antes: a grade mostra de quem é
    await comTransicao(() => {
      setTocado(amuleto);
      setNaGrade(false);
    });
  }

  function escolherOutro(): void {
    flushSync(() => setViajante(escolhido?.id ?? null));
    void comTransicao(() => setNaGrade(true)).then(() => setViajante(null));
  }

  return (
    <main className="tela">
      <div className="topo">
        <Marca tamanho="pequena" />
        <button
          type="button"
          className="botao-leve"
          onClick={() => (editando ? mudarLocal({ editando: false }) : void agir({ tipo: "desfazer" }))}
        >
          Voltar
        </button>
      </div>

      {escolhido === undefined ? (
        <>
          <Avatar amuleto={eu.amuleto} cor={eu.cor} tamanho="grande" />
          <h2 className="titulo centro" id="rotulo-amuleto">
            Escolha seu amuleto
          </h2>
          <p className="subtitulo centro">Cada amuleto é de uma pessoa só.</p>
          <div className="amuletos" role="group" aria-labelledby="rotulo-amuleto">
            {AMULETOS.map((a) => {
              const dono = estado.pessoas.find((p) => p.amuleto === a.id && p.id !== eu.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  className="amuleto"
                  disabled={dono !== undefined}
                  aria-pressed={eu.amuleto === a.id}
                  aria-label={dono ? `${a.nome}, já é ${deFulano(dono)}` : undefined}
                  onClick={() => void escolher(a.id)}
                >
                  <span className="disco" style={a.id === viajante ? VIAJANTE : undefined}>
                    <IconeAmuleto id={a.id} />
                  </span>
                  <span>{dono ? `É ${deFulano(dono)}` : a.nome}</span>
                </button>
              );
            })}
          </div>

          {editando && (
            <button type="button" className="link" onClick={() => setSaindo(true)}>
              Não sou {comArtigo(eu)}
            </button>
          )}

          <div className="empurra">
            <button
              type="button"
              className="botao"
              disabled={eu.amuleto === null}
              onClick={() => mudarLocal({ passo: "cor" })}
            >
              Continuar
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="titulo centro">Seu amuleto</h2>
          <Escolha nome={escolhido.nome}>
            <Avatar amuleto={escolhido.id} cor={eu.cor} tamanho="grande" />
          </Escolha>
          <div className="empurra dupla">
            <button type="button" className="botao" onClick={() => mudarLocal({ passo: "cor" })}>
              Continuar
            </button>
            <button type="button" className="botao-leve largo" onClick={escolherOutro}>
              Escolher outro amuleto
            </button>
          </div>
        </>
      )}

      <Folha aberta={saindo} aoFechar={() => setSaindo(false)} rotulo="Sair deste lugar">
        <h3>Você não é {comArtigo(eu)}?</h3>
        <p>O lugar {deFulano(eu)} fica livre de novo, e o amuleto também.</p>
        <div className="acoes">
          <button
            type="button"
            className="botao"
            onClick={() => {
              setSaindo(false);
              mudarLocal({ editando: false });
              void agir({ tipo: "desfazer" });
            }}
          >
            Não sou {comArtigo(eu)}
          </button>
          <button type="button" className="botao-leve largo" onClick={() => setSaindo(false)}>
            Cancelar
          </button>
        </div>
      </Folha>
    </main>
  );
}

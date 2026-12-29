import type { CSSProperties } from "react";
import { CORES } from "../../compartilhado/catalogo";
import { Avatar } from "../pecas/Avatar";
import { Marca } from "../pecas/Marca";
import { euNaFesta, type PropsDeTela } from "./tipos";

/** Terceira tela: a cor do que a pessoa quer atrair para 2027. Pode repetir. */
export function Cor({ estado, agir, local, mudarLocal }: PropsDeTela) {
  const eu = euNaFesta(estado);
  if (eu === undefined) return null;
  const editando = eu.pronta && local.editando;
  const minha = CORES.find((c) => c.id === eu.cor);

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
            style={{ "--c": c.hex, "--t": c.texto } as CSSProperties}
            aria-label={`${c.nome}, para atrair ${c.desejo}`}
            aria-pressed={eu.cor === c.id}
            onClick={() => void agir({ tipo: "escolherCor", cor: c.id })}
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
    </main>
  );
}

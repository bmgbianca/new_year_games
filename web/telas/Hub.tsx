import { useState, type CSSProperties } from "react";
import { CORES } from "../../compartilhado/catalogo";
import { JOGOS, type Jogo } from "../jogos";
import { Contagem } from "../pecas/Contagem";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { ListaDaSala } from "./Sala";
import { euNaFesta, type PropsDeTela } from "./tipos";

/** Quinta tela: a contagem para 2027 e as brincadeiras. */
export function Hub({ estado, aoConduzir }: PropsDeTela & { aoConduzir(): void }) {
  const [jogo, setJogo] = useState<Jogo | null>(null);
  const [vendoSala, setVendoSala] = useState(false);
  const eu = euNaFesta(estado);
  if (eu === undefined) return null;
  const prontas = estado.pessoas.filter((p) => p.pronta);

  return (
    <main className="tela">
      <div className="topo">
        <Marca tamanho="pequena" />
        <div className="fileira">
          {eu.conduz && (
            <button type="button" className="botao-leve" onClick={aoConduzir}>
              Conduzir
            </button>
          )}
          <button
            type="button"
            className="gente-mini"
            aria-label={`Ver quem está na sala (${prontas.length})`}
            onClick={() => setVendoSala(true)}
          >
            <span className="pilha">
              {prontas.slice(0, eu.conduz ? 3 : 5).map((p) => (
                <span key={p.id} style={{ "--c": CORES.find((c) => c.id === p.cor)?.hex } as CSSProperties} />
              ))}
            </span>
            <span>{eu.conduz ? prontas.length : `${prontas.length} na sala`}</span>
          </button>
        </div>
      </div>

      <Contagem />

      <div className="secao">
        <h2>Brincadeiras</h2>
        <span>toque para ver</span>
      </div>

      <div className="jogos">
        {JOGOS.map((j) => (
          <button
            key={j.id}
            type="button"
            className="jogo"
            style={{ "--cor": j.cor } as CSSProperties}
            onClick={() => setJogo(j)}
          >
            <span className="icone" aria-hidden="true">
              {j.icone}
            </span>
            <span>
              <h3>{j.titulo}</h3>
              <p>{j.texto}</p>
              <span className="meta">
                {j.meta.map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </span>
            </span>
          </button>
        ))}
      </div>

      <Folha aberta={jogo !== null} aoFechar={() => setJogo(null)} rotulo={jogo?.titulo ?? ""}>
        {jogo && (
          <div style={{ "--cor": jogo.cor } as CSSProperties}>
            <div className="icone-grande" aria-hidden="true">
              {jogo.icone}
            </div>
            <h3>{jogo.titulo}</h3>
            <p>{jogo.texto}</p>
            <span className="aviso">Em preparação</span>
            <button type="button" className="botao" onClick={() => setJogo(null)}>
              Voltar
            </button>
          </div>
        )}
      </Folha>

      <Folha aberta={vendoSala} aoFechar={() => setVendoSala(false)} rotulo="Quem está na sala" alta>
        <h3>Quem está na sala</h3>
        <ListaDaSala estado={estado} />
        <button type="button" className="botao" onClick={() => setVendoSala(false)}>
          Voltar
        </button>
      </Folha>
    </main>
  );
}

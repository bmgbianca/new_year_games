import { useState, type CSSProperties } from "react";
import { CORES } from "../../compartilhado/catalogo";
import { JOGOS, type Jogo } from "../jogos";
import { Contagem } from "../pecas/Contagem";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { BRINCADEIRAS, type Brincadeira } from "../../compartilhado/tipos";
import { comArtigo, deFulano, quemGanhou } from "../textos";
import { QuizRegras } from "./QuizRegras";
import { LeilaoRegras } from "./LeilaoRegras";
import { ResolucoesRegras } from "./ResolucoesRegras";
import { ListaDaSala } from "./Sala";
import { euNaFesta, type PropsDeTela } from "./tipos";

/** Quinta tela: a contagem para 2027 e as brincadeiras. */
export function Hub({ estado, agir, mudarLocal, aoConduzir }: PropsDeTela & { aoConduzir(): void }) {
  const [jogo, setJogo] = useState<Jogo | null>(null);
  const [vendoSala, setVendoSala] = useState(false);
  const [saindo, setSaindo] = useState(false);
  /** As brincadeiras prontas abrem a tela de regras; as outras ainda mostram "Em preparação". */
  const [regras, setRegras] = useState<Brincadeira | null>(null);
  const eu = euNaFesta(estado);
  if (eu === undefined) return null;
  if (regras === "retrospectiva") return <QuizRegras estado={estado} agir={agir} aoVoltar={() => setRegras(null)} />;
  if (regras === "resolucoes") return <ResolucoesRegras estado={estado} agir={agir} aoVoltar={() => setRegras(null)} />;
  if (regras === "leilao") return <LeilaoRegras estado={estado} agir={agir} aoVoltar={() => setRegras(null)} />;
  const prontas = estado.pessoas.filter((p) => p.pronta);
  /** Quem ganhou a brincadeira, se ela já foi jogada até o resultado. */
  const resultado = (id: string): string | null => {
    const ids = estado.campeoes[id as Brincadeira];
    if (ids === undefined) return null;
    return quemGanhou(estado.pessoas.filter((p) => ids.includes(p.id)));
  };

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
            className={resultado(j.id) === null ? "jogo" : "jogo jogada"}
            style={{ "--cor": j.cor } as CSSProperties}
            onClick={() => (BRINCADEIRAS.includes(j.id as Brincadeira) ? setRegras(j.id as Brincadeira) : setJogo(j))}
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
              {resultado(j.id) !== null && (
                <span className="venceu">
                  <span aria-hidden="true">🏆</span> {resultado(j.id)}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>

      <button type="button" className="link" onClick={() => setSaindo(true)}>
        Sair e voltar às fotos
      </button>

      <Folha aberta={saindo} aoFechar={() => setSaindo(false)} rotulo="Sair e voltar às fotos">
        <h3>Voltar às fotos?</h3>
        <p>
          Você deixa de ser {comArtigo(eu)} neste celular. O lugar {deFulano(eu)} fica livre de novo, e o amuleto
          também.
        </p>
        <div className="acoes">
          <button
            type="button"
            className="botao"
            onClick={() => {
              setSaindo(false);
              mudarLocal({ passo: "amuleto", editando: false });
              void agir({ tipo: "desfazer" });
            }}
          >
            Sair
          </button>
          <button type="button" className="botao-leve largo" onClick={() => setSaindo(false)}>
            Ficar aqui
          </button>
        </div>
      </Folha>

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

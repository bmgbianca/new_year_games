import type { CSSProperties } from "react";
import { CORES } from "../../compartilhado/catalogo";
import type { EstadoPublico } from "../../compartilhado/tipos";
import { Avatar } from "../pecas/Avatar";
import { Marca } from "../pecas/Marca";
import { euNaFesta, type PropsDeTela } from "./tipos";
import { comArtigo } from "../textos";

/** A lista de quem já está pronta. Na sala, a linha da própria pessoa abre a troca de avatar. */
export function ListaDaSala(props: { estado: EstadoPublico; aoTocarEmMim?: () => void }) {
  const prontas = props.estado.pessoas.filter((p) => p.pronta);
  return (
    <ul className="lista-gente">
      {prontas.map((p, i) => {
        const desejo = CORES.find((c) => c.id === p.cor)?.desejo ?? "";
        const sou = p.id === props.estado.voce;
        const miolo = (
          <>
            <Avatar amuleto={p.amuleto} cor={p.cor} />
            <span className="quem">
              <span className="nome">{p.nome}</span>
              <span className="quer">quer {desejo}</span>
              {sou && props.aoTocarEmMim && <span className="quer trocar">toque para trocar</span>}
            </span>
            {sou && <span className="etiqueta">Você</span>}
            {!sou && p.ausente && <span className="etiqueta neutra">ausente</span>}
          </>
        );
        const classe = p.ausente && !sou ? "pessoa ausente" : "pessoa";
        const estilo = { animationDelay: `${i * 60}ms` } as CSSProperties;
        return (
          <li key={p.id}>
            {sou && props.aoTocarEmMim ? (
              <button type="button" className={classe} style={estilo} onClick={props.aoTocarEmMim}>
                {miolo}
              </button>
            ) : (
              <div className={classe} style={estilo}>
                {miolo}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Quarta tela: quem já chegou. Só quem conduz abre as brincadeiras. */
export function Sala({ estado, agir, mudarLocal, aoConduzir }: PropsDeTela & { aoConduzir(): void }) {
  const eu = euNaFesta(estado);
  if (eu === undefined) return null;
  const prontas = estado.pessoas.filter((p) => p.pronta).length;
  const total = estado.pessoas.length;
  const quemConduz = estado.pessoas.find((p) => p.conduz);

  return (
    <main className="tela">
      <div className="topo">
        <Marca tamanho="pequena" />
        {eu.conduz && (
          <button type="button" className="botao-leve" onClick={aoConduzir}>
            Conduzir
          </button>
        )}
      </div>

      <h2 className="titulo">Quem já chegou</h2>
      <p className="subtitulo">
        {prontas} de {total} na sala.{prontas === total ? " Tudo pronto!" : ""}
      </p>

      <ListaDaSala estado={estado} aoTocarEmMim={() => mudarLocal({ editando: true, passo: "amuleto" })} />

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "abrirHub" })}>
            Abrir as brincadeiras
          </button>
        ) : (
          <p className="espera" role="status">
            Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} abrir as brincadeiras
          </p>
        )}
      </div>
    </main>
  );
}

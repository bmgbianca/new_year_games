import { faltaEntender } from "../../compartilhado/regras";
import type { Acao, Brincadeira, EstadoPublico, Resposta } from "../../compartilhado/tipos";
import { aguardandoComecar, comArtigo, faltaTocar } from "../textos";

/**
 * O fim de toda tela de regras. Quem joga toca em "Ok, entendi" e fica esperando ali mesmo; quem
 * conduz só consegue começar depois de todos os prontos terem tocado.
 */
export function RodapeDasRegras(props: {
  estado: EstadoPublico;
  agir(acao: Acao): Promise<Resposta>;
  brincadeira: Brincadeira;
  /** A ação de quem conduz e o texto do botão dela. */
  comecar: Acao;
  rotulo: string;
  /** O que aparece para todo mundo quando a brincadeira começa: "A primeira carta aparece aqui…". */
  nota: string;
  /** Quantas pessoas prontas a brincadeira pede, no mínimo. */
  minimo?: number;
}) {
  const { estado, agir, brincadeira } = props;
  const eu = estado.pessoas.find((p) => p.id === estado.voce);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const prontas = estado.pessoas.filter((p) => p.pronta);
  const entenderam = estado.entenderam[brincadeira] ?? [];
  const faltam = faltaEntender(estado.pessoas, entenderam)
    .map((id) => estado.pessoas.find((p) => p.id === id))
    .filter((p) => p !== undefined);
  /** Quem joga (os prontos que não conduzem) e, deles, quantos já tocaram. */
  const jogam = prontas.filter((p) => !p.conduz);
  const jaForam = jogam.length - faltam.length;

  if (eu?.conduz) {
    const poucos = prontas.length < (props.minimo ?? 1);
    return (
      <>
        {faltam.length > 0 ? (
          <p className="nota falta" role="status">
            {faltaTocar(faltam)}
          </p>
        ) : (
          jogam.length > 0 && (
            <p className="nota" role="status">
              Todo mundo já entendeu as regras.
            </p>
          )
        )}
        <div className="empurra">
          <button
            type="button"
            className="botao"
            disabled={poucos || faltam.length > 0}
            onClick={() => void agir(props.comecar)}
          >
            {props.rotulo}
          </button>
        </div>
      </>
    );
  }

  if (eu !== undefined && entenderam.includes(eu.id)) {
    return (
      <div className="empurra">
        <p className="contagem" role="status">
          {jaForam} de {jogam.length} já {jaForam === 1 ? "entendeu" : "entenderam"}
        </p>
        <p className="espera" role="status">
          {aguardandoComecar(quemConduz)}
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="nota">
        Quem começa a brincadeira é {quemConduz ? comArtigo(quemConduz) : "quem conduz"}. {props.nota}
      </p>
      <div className="empurra">
        <button type="button" className="botao" onClick={() => void agir({ tipo: "entendi", brincadeira })}>
          Ok, entendi
        </button>
      </div>
    </>
  );
}

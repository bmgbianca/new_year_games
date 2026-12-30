import { useEffect, useState, type FormEvent } from "react";
import {
  MINIMO_DE_AUTORES,
  RESOLUCOES_POR_PESSOA,
  TAMANHO_DA_RESOLUCAO,
  type ResolucoesPublico,
} from "../../compartilhado/resolucoes";
import type { EstadoPublico, PessoaPublica } from "../../compartilhado/tipos";
import { Avatar } from "../pecas/Avatar";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { Placar } from "../pecas/Placar";
import { comArtigo, comArtigoNoInicio, juntar } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

interface Pedaco {
  estado: EstadoPublico;
  jogo: ResolucoesPublico;
  eu: PessoaPublica;
  agir: PropsDeTela["agir"];
}

const pessoaDe = (estado: EstadoPublico, id: string | null): PessoaPublica | undefined =>
  estado.pessoas.find((p) => p.id === id);

const EXEMPLOS = ["Ex.: aprender a surfar", "Ex.: ligar mais para a família", "Ex.: guardar dinheiro para viajar"];

/** Primeira etapa: cada um escreve as suas resoluções, sem assinar. */
function Escrever({ estado, jogo, eu, agir }: Pedaco) {
  const [textos, setTextos] = useState<string[]>(() => jogo.minhas ?? Array<string>(RESOLUCOES_POR_PESSOA).fill(""));
  const [trocando, setTrocando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const entregue = jogo.minhas !== null && !trocando;
  const prontas = estado.pessoas.filter((p) => p.pronta);
  const faltam = prontas.filter((p) => !jogo.escreveram.includes(p.id));
  const completo = textos.every((t) => t.trim() !== "");
  const quemConduz = estado.pessoas.find((p) => p.conduz);

  async function entregar(evento: FormEvent): Promise<void> {
    evento.preventDefault();
    if (!completo) return;
    const resposta = await agir({ tipo: "resolucoesEscrever", textos: textos.map((t) => t.trim()) });
    if (resposta.ok) setTrocando(false);
  }

  function distribuir(): void {
    if (faltam.length > 0) setConfirmando(true);
    else void agir({ tipo: "resolucoesDistribuir" });
  }

  return (
    <form className="miolo" onSubmit={(e) => void entregar(e)}>
      <h2 className="enunciado">Escreva {RESOLUCOES_POR_PESSOA} resoluções para 2027</h2>
      <p className="dica">Ninguém vai ver o seu nome junto delas. Disfarce o estilo para não te descobrirem!</p>

      {entregue ? (
        <>
          <ol className="papeis">
            {(jogo.minhas ?? []).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
          <button
            type="button"
            className="link"
            onClick={() => {
              setTextos(jogo.minhas ?? textos);
              setTrocando(true);
            }}
          >
            Trocar o que escrevi
          </button>
        </>
      ) : (
        <div className="linhas">
          {textos.map((t, i) => (
            <label key={i}>
              <span className="num" aria-hidden="true">
                {i + 1}
              </span>
              <textarea
                className="campo"
                value={t}
                rows={2}
                maxLength={TAMANHO_DA_RESOLUCAO}
                placeholder={EXEMPLOS[i % EXEMPLOS.length]}
                aria-label={`Resolução ${i + 1}`}
                onChange={(e) => {
                  const novo = e.target.value;
                  setTextos((antes) => antes.map((antigo, j) => (j === i ? novo : antigo)));
                }}
              />
            </label>
          ))}
        </div>
      )}

      <div className="empurra">
        <p className="contagem" role="status">
          {jogo.escreveram.length} de {prontas.length} já {jogo.escreveram.length === 1 ? "entregou" : "entregaram"}
        </p>
        {!entregue ? (
          <button type="submit" className="botao" disabled={!completo}>
            Entregar
          </button>
        ) : eu.conduz ? (
          <button type="button" className="botao" disabled={jogo.escreveram.length < MINIMO_DE_AUTORES} onClick={distribuir}>
            Distribuir as resoluções
          </button>
        ) : (
          <p className="espera">
            Entregue! Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} distribuir as resoluções
          </p>
        )}
      </div>

      <Folha aberta={confirmando} aoFechar={() => setConfirmando(false)} rotulo="Distribuir as resoluções">
        <h3>Distribuir sem esperar?</h3>
        <p>
          {faltam.length === 1 ? "Ainda falta" : "Ainda faltam"} {juntar(faltam.map(comArtigo))}. Quem não entregou fica
          de fora desta brincadeira.
        </p>
        <div className="acoes">
          <button
            type="button"
            className="botao"
            onClick={() => {
              setConfirmando(false);
              void agir({ tipo: "resolucoesDistribuir" });
            }}
          >
            Distribuir assim mesmo
          </button>
          <button type="button" className="botao-leve largo" onClick={() => setConfirmando(false)}>
            Esperar mais um pouco
          </button>
        </div>
      </Folha>
    </form>
  );
}

/** Segunda etapa: para cada resolução recebida, apostar em quem escreveu. */
function Adivinhar({ estado, jogo, eu, agir }: Pedaco) {
  const [apostas, setApostas] = useState<Record<number, string>>(() =>
    Object.fromEntries(jogo.recebidas.flatMap((r) => (r.palpite === null ? [] : [[r.id, r.palpite]]))),
  );
  const [trocando, setTrocando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const jogando = jogo.jogadores.includes(eu.id);
  const entregue = jogo.palpitaram.includes(eu.id) && !trocando;
  const outros = jogo.jogadores.flatMap((id) => {
    const p = pessoaDe(estado, id);
    return p === undefined || p.id === eu.id ? [] : [p];
  });
  const faltam = jogo.jogadores.filter((id) => !jogo.palpitaram.includes(id)).map((id) => pessoaDe(estado, id));
  const completo = jogo.recebidas.every((r) => apostas[r.id] !== undefined);
  const quemConduz = estado.pessoas.find((p) => p.conduz);

  async function entregar(evento: FormEvent): Promise<void> {
    evento.preventDefault();
    if (!completo) return;
    const resposta = await agir({ tipo: "resolucoesPalpitar", palpites: apostas });
    if (resposta.ok) setTrocando(false);
  }

  return (
    <form className="miolo" onSubmit={(e) => void entregar(e)}>
      <h2 className="enunciado">De quem é cada resolução?</h2>
      <p className="dica">
        {jogando
          ? "Estas caíram para você. Toque em quem você acha que escreveu cada uma."
          : "Você não entregou resoluções, então fica de fora desta rodada. Já já começa a revelação."}
      </p>

      <ol className="recebidas">
        {jogo.recebidas.map((r) => {
          const escolhida = pessoaDe(estado, apostas[r.id] ?? null);
          return (
            <li key={r.id}>
              <p className="papel">{r.texto}</p>
              {entregue ? (
                <p className="aposta-feita">
                  Sua aposta: {escolhida && <Avatar amuleto={escolhida.amuleto} cor={escolhida.cor} />}
                  <b>{escolhida?.nome}</b>
                </p>
              ) : (
                <div className="suspeitos" role="group" aria-label="Quem escreveu?">
                  {outros.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="suspeito"
                      aria-pressed={apostas[r.id] === p.id}
                      onClick={() => setApostas((antes) => ({ ...antes, [r.id]: p.id }))}
                    >
                      <Avatar amuleto={p.amuleto} cor={p.cor} />
                      <span>{p.nome}</span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {jogando && entregue && (
        <button type="button" className="link" onClick={() => setTrocando(true)}>
          Trocar apostas
        </button>
      )}

      <div className="empurra">
        <p className="contagem" role="status">
          {jogo.palpitaram.length} de {jogo.jogadores.length} já {jogo.palpitaram.length === 1 ? "apostou" : "apostaram"}
        </p>
        {jogando && !entregue ? (
          <button type="submit" className="botao" disabled={!completo}>
            Entregar apostas
          </button>
        ) : eu.conduz ? (
          <button type="button" className="botao" onClick={() => setConfirmando(true)}>
            Começar a revelação
          </button>
        ) : (
          <p className="espera">
            {jogando ? "Apostas entregues. " : ""}Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} começar a
            revelação
          </p>
        )}
      </div>

      <Folha aberta={confirmando} aoFechar={() => setConfirmando(false)} rotulo="Começar a revelação">
        <h3>Começar sem esperar?</h3>
        <p>
          {faltam.length === 1 ? "Ainda falta" : "Ainda faltam"}{" "}
          {juntar(faltam.flatMap((p) => (p === undefined ? [] : [comArtigo(p)])))} apostar. Quem não apostou fica sem
          palpite e não pontua.
        </p>
        <div className="acoes">
          <button
            type="button"
            className="botao"
            onClick={() => {
              setConfirmando(false);
              void agir({ tipo: "resolucoesRevelar" });
            }}
          >
            Começar assim mesmo
          </button>
          <button type="button" className="botao-leve largo" onClick={() => setConfirmando(false)}>
            Esperar mais um pouco
          </button>
        </div>
      </Folha>
    </form>
  );
}

/** Uma pessoa numa linha da revelação: o rótulo em cima, o avatar e o nome. */
function Quem({ rotulo, pessoa, vazio }: { rotulo: string; pessoa: PessoaPublica | undefined; vazio: string }) {
  return (
    <span className="quem">
      <small>{rotulo}</small>
      {pessoa ? (
        <>
          <Avatar amuleto={pessoa.amuleto} cor={pessoa.cor} />
          <b>{pessoa.nome}</b>
        </>
      ) : (
        <>
          <Avatar amuleto={null} cor={null} />
          <b className="vazio">{vazio}</b>
        </>
      )}
    </span>
  );
}

/** Terceira etapa: as resoluções uma a uma, para todos. Primeiro a aposta, depois quem escreveu. */
function Revelar({ estado, jogo, eu, agir }: Pedaco) {
  const mesa = jogo.naMesa;
  if (mesa === null) return null;
  const para = pessoaDe(estado, mesa.para);
  const palpite = pessoaDe(estado, mesa.palpite);
  const autor = pessoaDe(estado, mesa.autor);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const ultima = mesa.numero >= mesa.total;

  return (
    <div className="miolo">
      <blockquote className="papel grande">{mesa.texto}</blockquote>

      {mesa.minha && !mesa.aberta && <p className="segredo">Esta é sua. Disfarce!</p>}

      <div className="aposta">
        <Quem rotulo="Caiu para" pessoa={para} vazio="" />
        <span className="seta" aria-hidden="true">
          →
        </span>
        <Quem rotulo="Apostou em" pessoa={palpite} vazio="ninguém" />
      </div>

      {mesa.aberta ? (
        <>
          <div className="autoria" role="status">
            {autor && <Avatar amuleto={autor.amuleto} cor={autor.cor} tamanho="grande" />}
            <p>
              <small>Quem escreveu</small>
              <b>{autor ? `Foi ${comArtigo(autor)}!` : ""}</b>
            </p>
          </div>
          <div className={mesa.acertou ? "resultado acertou" : "resultado errou"}>
            <svg className="selo" viewBox="0 0 24 24" aria-hidden="true">
              <path d={mesa.acertou ? "M5 12.5l4.5 4.5L19 7.5" : "M6.5 6.5l11 11M17.5 6.5l-11 11"} />
            </svg>
            <span className="dizeres">
              <b>
                {para ? comArtigoNoInicio(para) : ""}{" "}
                {mesa.acertou ? "acertou!" : mesa.palpite === null ? "ficou sem palpite" : "errou!"}
              </b>
              <small>{mesa.acertou ? "Mais 1 ponto." : "Sem ponto nesta."}</small>
            </span>
          </div>

          <h3>Placar</h3>
          <Placar estado={estado} placar={jogo.placar} />
        </>
      ) : (
        <p className="suspense">Quem será que escreveu?</p>
      )}

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "resolucoesAvancar" })}>
            {!mesa.aberta ? "Revelar quem escreveu" : ultima ? "Ver o resultado" : "Próxima resolução"}
          </button>
        ) : (
          <p className="espera" role="status">
            Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"}{" "}
            {!mesa.aberta ? "revelar quem escreveu" : ultima ? "mostrar o resultado" : "passar para a próxima"}
          </p>
        )}
      </div>
    </div>
  );
}

/** O resultado: quem acertou mais apostas. */
function Fim({ estado, jogo, eu, agir }: Pedaco) {
  const vencedores = (jogo.vencedores ?? []).map((id) => pessoaDe(estado, id)).filter((p) => p !== undefined);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const primeiro = vencedores[0];

  return (
    <div className="miolo">
      <h2 className="titulo centro">Resultado</h2>
      <div className="vencedores">
        {vencedores.map((p) => (
          <Avatar key={p.id} amuleto={p.amuleto} cor={p.cor} tamanho="grande" />
        ))}
      </div>
      <p className="manchete" role="status">
        {primeiro === undefined
          ? "Ninguém acertou nenhuma aposta."
          : vencedores.length === 1
            ? `${comArtigoNoInicio(primeiro)} ganhou!`
            : `Empate! ${juntar([comArtigoNoInicio(primeiro), ...vencedores.slice(1).map(comArtigo)])} dividem os pontos da brincadeira.`}
      </p>

      <h3>Placar final</h3>
      <Placar estado={estado} placar={jogo.placar} />

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "resolucoesEncerrar" })}>
            Voltar às brincadeiras
          </button>
        ) : (
          <p className="espera" role="status">
            Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} voltar às brincadeiras
          </p>
        )}
      </div>
    </div>
  );
}

const ETAPA_NO_ALTO: Record<string, string> = {
  escrever: "Etapa 1 de 3 · escrever",
  adivinhar: "Etapa 2 de 3 · adivinhar",
};

/** "De quem é a resolução?": todo mundo na mesma etapa ao mesmo tempo, cada um no seu celular. */
export function Resolucoes({ estado, agir }: PropsDeTela) {
  const [encerrando, setEncerrando] = useState(false);
  const jogo = estado.resolucoes;
  const eu = euNaFesta(estado);
  const passo = jogo === null ? "" : `${jogo.etapa}-${jogo.naMesa?.numero ?? 0}-${jogo.naMesa?.aberta ?? false}`;

  // Cada etapa e cada resolução da revelação começam do alto da página.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [passo]);

  if (jogo === null || eu === undefined) return null;
  const pedaco: Pedaco = { estado, jogo, eu, agir };

  return (
    <main className="tela quiz resolucoes">
      <div className="topo">
        <Marca tamanho="pequena" />
        {eu.conduz && jogo.etapa !== "fim" && (
          <button type="button" className="botao-leve" onClick={() => setEncerrando(true)}>
            Encerrar
          </button>
        )}
      </div>

      {jogo.etapa !== "fim" && (
        <span className="andamento">
          {jogo.naMesa ? `Resolução ${jogo.naMesa.numero} de ${jogo.naMesa.total}` : ETAPA_NO_ALTO[jogo.etapa]}
        </span>
      )}

      {jogo.etapa === "escrever" && <Escrever {...pedaco} />}
      {jogo.etapa === "adivinhar" && <Adivinhar {...pedaco} />}
      {jogo.etapa === "revelar" && <Revelar {...pedaco} />}
      {jogo.etapa === "fim" && <Fim {...pedaco} />}

      <Folha aberta={encerrando} aoFechar={() => setEncerrando(false)} rotulo="Encerrar a brincadeira">
        <h3>Encerrar a brincadeira?</h3>
        <p>Ela acaba agora para todo mundo, sem resultado, e o que foi escrito se perde.</p>
        <div className="acoes">
          <button
            type="button"
            className="botao perigo"
            onClick={() => {
              setEncerrando(false);
              void agir({ tipo: "resolucoesEncerrar" });
            }}
          >
            Encerrar
          </button>
          <button type="button" className="botao-leve largo" onClick={() => setEncerrando(false)}>
            Continuar jogando
          </button>
        </div>
      </Folha>
    </main>
  );
}

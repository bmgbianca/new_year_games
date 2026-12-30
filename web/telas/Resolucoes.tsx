import { useEffect, useState, type FormEvent } from "react";
import {
  DESEJOS_POR_PESSOA,
  MINIMO_DE_AUTORES,
  RESOLUCOES_POR_PESSOA,
  TAMANHO_DA_PALAVRA,
  TAMANHO_DA_RESOLUCAO,
  TEMPO_POR_VOTACAO_MS,
  type CartaNaMesa,
  type Escritas,
  type ResolucoesPublico,
  type TipoDeCarta,
} from "../../compartilhado/resolucoes";
import type { EstadoPublico, PessoaPublica } from "../../compartilhado/tipos";
import { Avatar } from "../pecas/Avatar";
import { Cronometro, useResta } from "../pecas/Cronometro";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { Placar } from "../pecas/Placar";
import { comArtigo, comArtigoNoInicio, emFulano, juntar } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

interface Pedaco {
  estado: EstadoPublico;
  jogo: ResolucoesPublico;
  eu: PessoaPublica;
  agir: PropsDeTela["agir"];
}

const pessoaDe = (estado: EstadoPublico, id: string | null): PessoaPublica | undefined =>
  estado.pessoas.find((p) => p.id === id);

/** As pessoas de uma lista de ids, na ordem dada, sem quem não existe mais. */
const pessoasDe = (estado: EstadoPublico, ids: string[]): PessoaPublica[] =>
  ids.flatMap((id) => {
    const p = pessoaDe(estado, id);
    return p === undefined ? [] : [p];
  });

/** As três perguntas, uma por tela. */
const PERGUNTAS = [
  {
    titulo: `Escreva ${RESOLUCOES_POR_PESSOA} resoluções para 2027`,
    dica: "O que você se propõe a fazer ou melhorar.",
    exemplos: ["Ex.: aprender a surfar", "Ex.: ligar mais para a família", "Ex.: dormir mais cedo"],
  },
  {
    titulo: `Escreva ${DESEJOS_POR_PESSOA} coisas que você deseja para 2027`,
    dica: "Pode ser algo mais abstrato, como “amor”, ou mais concreto, como “fazer 3 viagens”.",
    exemplos: ["Ex.: amor", "Ex.: fazer 3 viagens", "Ex.: viajar"],
  },
  {
    titulo: "Escreva uma palavra que você quer que seja a regente do seu ano de 2027",
    dica: "Uma palavra só, sem espaços.",
    exemplos: ["Ex.: coragem"],
  },
] as const;

const EM_BRANCO: Escritas = {
  resolucoes: Array<string>(RESOLUCOES_POR_PESSOA).fill(""),
  desejos: Array<string>(DESEJOS_POR_PESSOA).fill(""),
  palavra: "",
};

/** As linhas numeradas de uma pergunta de várias respostas. */
function Linhas({
  textos,
  exemplos,
  rotulo,
  aoMudar,
}: {
  textos: string[];
  exemplos: readonly string[];
  rotulo: string;
  aoMudar(indice: number, texto: string): void;
}) {
  return (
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
            placeholder={exemplos[i % exemplos.length]}
            aria-label={`${rotulo} ${i + 1}`}
            onChange={(e) => aoMudar(i, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

/** Primeira etapa: cada um responde às três perguntas, sem assinar. */
function Escrever({ estado, jogo, eu, agir }: Pedaco) {
  const [rascunho, setRascunho] = useState<Escritas>(() => jogo.minhas ?? EM_BRANCO);
  const [passo, setPasso] = useState(0);
  const [trocando, setTrocando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const entregue = jogo.minhas !== null && !trocando;
  const prontas = estado.pessoas.filter((p) => p.pronta);
  const faltam = prontas.filter((p) => !jogo.escreveram.includes(p.id));
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const pergunta = PERGUNTAS[passo] ?? PERGUNTAS[0];
  const completo = [
    rascunho.resolucoes.every((t) => t.trim() !== ""),
    rascunho.desejos.every((t) => t.trim() !== ""),
    rascunho.palavra !== "",
  ];

  // Cada pergunta começa do alto da página.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [passo, entregue]);

  async function seguir(evento: FormEvent): Promise<void> {
    evento.preventDefault();
    if (entregue || !completo[passo]) return;
    if (passo < PERGUNTAS.length - 1) {
      setPasso(passo + 1);
      return;
    }
    const resposta = await agir({
      tipo: "resolucoesEscrever",
      resolucoes: rascunho.resolucoes.map((t) => t.trim()),
      desejos: rascunho.desejos.map((t) => t.trim()),
      palavra: rascunho.palavra,
    });
    if (resposta.ok) {
      setTrocando(false);
      setPasso(0);
    }
  }

  function liberar(): void {
    if (faltam.length > 0) setConfirmando(true);
    else void agir({ tipo: "resolucoesLiberar" });
  }

  return (
    <form className="miolo" onSubmit={(e) => void seguir(e)}>
      <span className="andamento">{entregue ? "Tudo entregue" : `Pergunta ${passo + 1} de ${PERGUNTAS.length}`}</span>

      {entregue ? (
        <>
          <h2 className="enunciado">O que você escreveu</h2>
          <p className="dica">Ninguém vê o seu nome junto. Dá para trocar até a votação começar.</p>
          <h3 className="grupo">Resoluções</h3>
          <ol className="papeis">
            {(jogo.minhas?.resolucoes ?? []).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
          <h3 className="grupo">Desejos</h3>
          <ol className="papeis">
            {(jogo.minhas?.desejos ?? []).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
          <h3 className="grupo">Palavra regente</h3>
          <p className="papel">{jogo.minhas?.palavra}</p>
          <button
            type="button"
            className="link"
            onClick={() => {
              setRascunho(jogo.minhas ?? rascunho);
              setPasso(0);
              setTrocando(true);
            }}
          >
            Trocar o que escrevi
          </button>
        </>
      ) : (
        <>
          <h2 className="enunciado">{pergunta.titulo}</h2>
          <p className="dica">{pergunta.dica}</p>
          {passo === 0 && (
            <Linhas
              textos={rascunho.resolucoes}
              exemplos={pergunta.exemplos}
              rotulo="Resolução"
              aoMudar={(i, novo) =>
                setRascunho((antes) => ({ ...antes, resolucoes: antes.resolucoes.map((t, j) => (j === i ? novo : t)) }))
              }
            />
          )}
          {passo === 1 && (
            <Linhas
              textos={rascunho.desejos}
              exemplos={pergunta.exemplos}
              rotulo="Desejo"
              aoMudar={(i, novo) =>
                setRascunho((antes) => ({ ...antes, desejos: antes.desejos.map((t, j) => (j === i ? novo : t)) }))
              }
            />
          )}
          {passo === 2 && (
            <input
              className="campo palavra"
              value={rascunho.palavra}
              maxLength={TAMANHO_DA_PALAVRA}
              placeholder={pergunta.exemplos[0]}
              aria-label="Palavra regente"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              onChange={(e) => {
                // Uma palavra só: os espaços nem entram.
                const semEspacos = e.target.value.replace(/\s+/g, "");
                setRascunho((antes) => ({ ...antes, palavra: semEspacos }));
              }}
            />
          )}
          {passo > 0 && (
            <button type="button" className="link" onClick={() => setPasso(passo - 1)}>
              Voltar à pergunta anterior
            </button>
          )}
        </>
      )}

      <div className="empurra">
        <p className="contagem" role="status">
          {jogo.escreveram.length} de {prontas.length} já {jogo.escreveram.length === 1 ? "entregou" : "entregaram"}
        </p>
        {!entregue ? (
          <button type="submit" className="botao" disabled={!completo[passo]}>
            {passo < PERGUNTAS.length - 1 ? "Continuar" : "Entregar"}
          </button>
        ) : eu.conduz ? (
          <button type="button" className="botao" disabled={jogo.escreveram.length < MINIMO_DE_AUTORES} onClick={liberar}>
            Liberar a votação
          </button>
        ) : (
          <p className="espera">
            Entregue! Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} liberar a votação
          </p>
        )}
      </div>

      <Folha aberta={confirmando} aoFechar={() => setConfirmando(false)} rotulo="Liberar a votação">
        <h3>Liberar sem esperar?</h3>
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
              void agir({ tipo: "resolucoesLiberar" });
            }}
          >
            Liberar assim mesmo
          </button>
          <button type="button" className="botao-leve largo" onClick={() => setConfirmando(false)}>
            Esperar mais um pouco
          </button>
        </div>
      </Folha>
    </form>
  );
}

const ROTULO: Record<TipoDeCarta, string> = { resolucao: "Resolução", desejo: "Desejo", palavra: "Palavra regente" };

/** A carta da mesa: o que é, em que número estamos e a frase. */
function Carta({ mesa }: { mesa: CartaNaMesa }) {
  return (
    <>
      <span className={`andamento ${mesa.tipo}`}>
        {ROTULO[mesa.tipo]} · {mesa.numero} de {mesa.total}
      </span>
      {/* Uma frase comprida vai em letra menor, para a votação caber na tela sem rolar. */}
      <blockquote className={`papel grande ${mesa.tipo}${mesa.texto.length > 70 ? " longa" : ""}`}>{mesa.texto}</blockquote>
    </>
  );
}

/** A votação: todos veem a mesma carta e tocam em quem acham que escreveu, com o tempo correndo. */
function Votar({ estado, jogo, eu, agir, mesa }: Pedaco & { mesa: CartaNaMesa }) {
  const resta = useResta(mesa.restaMs);
  const [toque, setToque] = useState<string | null>(null);
  const escolhido = toque ?? mesa.meuVoto;
  const jogando = jogo.jogadores.includes(eu.id);
  const outros = pessoasDe(estado, jogo.jogadores).filter((p) => p.id !== eu.id);
  const acabou = resta !== null && resta <= 0;
  const votos = mesa.votaram.length;

  async function votarEm(id: string): Promise<void> {
    setToque(id);
    const resposta = await agir({ tipo: "resolucoesVotar", em: id });
    if (!resposta.ok) setToque(null);
  }

  return (
    <div className="miolo">
      <Carta mesa={mesa} />
      {resta !== null && <Cronometro resta={resta} total={TEMPO_POR_VOTACAO_MS} alerta={5} />}

      {mesa.minha ? (
        <>
          <p className="segredo">Esta é sua. Disfarce!</p>
          <p className="dica">Os outros estão votando em quem escreveu. Na sua, você não vota.</p>
        </>
      ) : !jogando ? (
        <p className="dica">Você não entregou as suas respostas, então só assiste a esta brincadeira.</p>
      ) : (
        <>
          <h3 className="quem-foi">{escolhido === null ? "Quem escreveu?" : "Voto anotado! Dá para trocar."}</h3>
          <div className="suspeitos" role="group" aria-label="Quem escreveu?">
            {outros.map((p) => (
              <button
                key={p.id}
                type="button"
                className="suspeito"
                aria-pressed={escolhido === p.id}
                disabled={acabou}
                onClick={() => void votarEm(p.id)}
              >
                <Avatar amuleto={p.amuleto} cor={p.cor} />
                <span>{p.nome}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="empurra">
        <p className="contagem" role="status">
          {votos === 0 ? "Ninguém votou ainda" : votos === 1 ? "1 já votou" : `${votos} já votaram`}
        </p>
      </div>
    </div>
  );
}

/** O resultado de quem olha a tela, na carta revelada. */
function MeuResultado({ estado, jogo, eu, mesa }: Omit<Pedaco, "agir"> & { mesa: CartaNaMesa }) {
  const autores = mesa.autores ?? [];
  const acertaram = mesa.acertaram ?? [];
  if (mesa.minha) {
    const podiam = jogo.jogadores.length - autores.length;
    return (
      <div className="resultado sua">
        <svg className="selo" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 4.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7z" />
        </svg>
        <span className="dizeres">
          <b>Era sua!</b>
          <small>
            {acertaram.length === 0
              ? "Ninguém descobriu."
              : acertaram.length === podiam
                ? "Todo mundo descobriu."
                : `${acertaram.length} de ${podiam} ${acertaram.length === 1 ? "descobriu" : "descobriram"}.`}
          </small>
        </span>
      </div>
    );
  }
  if (!jogo.jogadores.includes(eu.id)) return null;
  const certo = acertaram.includes(eu.id);
  const votado = pessoaDe(estado, mesa.meuVoto);
  return (
    <div className={certo ? "resultado acertou" : "resultado errou"}>
      <svg className="selo" viewBox="0 0 24 24" aria-hidden="true">
        <path d={certo ? "M5 12.5l4.5 4.5L19 7.5" : "M6.5 6.5l11 11M17.5 6.5l-11 11"} />
      </svg>
      <span className="dizeres">
        <b>{certo ? "Você acertou!" : mesa.meuVoto === null ? "Você não votou!" : "Você errou!"}</b>
        <small>
          {certo ? "Mais 1 ponto." : votado ? `Você votou ${emFulano(votado)}.` : "O tempo acabou. Sem ponto nesta."}
        </small>
      </span>
    </div>
  );
}

/** A carta revelada: quem escreveu, como foi para quem olha, os votos e o placar. */
function Revelar({ estado, jogo, eu, agir, mesa }: Pedaco & { mesa: CartaNaMesa }) {
  const autores = pessoasDe(estado, mesa.autores ?? []);
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const ultima = mesa.numero >= mesa.total;
  const primeiro = autores[0];
  // Os votos, agrupados por quem os recebeu: os mais votados primeiro.
  const votados = pessoasDe(estado, [...new Set((mesa.votos ?? []).map((v) => v.em))])
    .map((p) => ({
      pessoa: p,
      de: pessoasDe(estado, (mesa.votos ?? []).filter((v) => v.em === p.id).map((v) => v.pessoa)),
    }))
    .sort((a, b) => b.de.length - a.de.length);

  return (
    <div className="miolo">
      <Carta mesa={mesa} />

      <div className="autoria" role="status">
        <span className="rostos">
          {autores.map((p) => (
            <Avatar key={p.id} amuleto={p.amuleto} cor={p.cor} tamanho="grande" />
          ))}
        </span>
        <p>
          <small>Quem escreveu</small>
          <b>
            {primeiro === undefined
              ? ""
              : autores.length === 1
                ? `Foi ${comArtigo(primeiro)}!`
                : `Foram ${juntar(autores.map(comArtigo))}!`}
          </b>
        </p>
      </div>

      <MeuResultado estado={estado} jogo={jogo} eu={eu} mesa={mesa} />

      <h3>Os votos</h3>
      {votados.length === 0 ? (
        <p className="ninguem">Ninguém votou a tempo.</p>
      ) : (
        <ul className="votos">
          {votados.map(({ pessoa, de }) => (
            <li key={pessoa.id} className={(mesa.autores ?? []).includes(pessoa.id) ? "certa" : undefined}>
              <Avatar amuleto={pessoa.amuleto} cor={pessoa.cor} />
              <span className="quem">
                <b>{pessoa.nome}</b>
                <small>
                  {de.length === 1 ? "Votou" : "Votaram"}: {juntar(de.map((p) => p.nome))}
                </small>
              </span>
              <span className="marca">
                {de.length} {de.length === 1 ? "voto" : "votos"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h3>Placar</h3>
      <Placar estado={estado} placar={jogo.placar} />

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "resolucoesAvancar" })}>
            {ultima ? "Ver o resultado" : "Próxima"}
          </button>
        ) : (
          <p className="espera" role="status">
            Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"}{" "}
            {ultima ? "mostrar o resultado" : "passar para a próxima"}
          </p>
        )}
      </div>
    </div>
  );
}

/** O resultado: quem acertou mais votos. */
function Fim({ estado, jogo, eu, agir }: Pedaco) {
  const vencedores = pessoasDe(estado, jogo.vencedores ?? []);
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
          ? "Ninguém acertou nenhum voto."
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

/** "De quem é a resolução?": todo mundo na mesma etapa ao mesmo tempo, cada um no seu celular. */
export function Resolucoes({ estado, agir }: PropsDeTela) {
  const [encerrando, setEncerrando] = useState(false);
  const jogo = estado.resolucoes;
  const eu = euNaFesta(estado);
  const mesa = jogo?.naMesa ?? null;
  const passo = jogo === null ? "" : `${jogo.etapa}-${mesa?.numero ?? 0}`;

  // Cada etapa e cada carta começam do alto da página.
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

      {jogo.etapa === "escrever" && <Escrever {...pedaco} />}
      {jogo.etapa === "votar" && mesa !== null && <Votar key={mesa.numero} {...pedaco} mesa={mesa} />}
      {jogo.etapa === "revelar" && mesa !== null && <Revelar {...pedaco} mesa={mesa} />}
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

import { useEffect, useState, type FormEvent } from "react";
import {
  MESES,
  TAMANHO_DA_RESPOSTA,
  TEMPO_POR_PERGUNTA_MS,
  type PerguntaPublica,
  type QuizPublico,
} from "../../compartilhado/quiz";
import type { EstadoPublico, PessoaPublica } from "../../compartilhado/tipos";
import { Avatar } from "../pecas/Avatar";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { comArtigo, comArtigoNoInicio } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

/** Como uma resposta aparece na tela: o mês vai e volta como número, mas se lê pelo nome. */
function legivel(pergunta: PerguntaPublica, resposta: string): string {
  return pergunta.tipo === "mes" ? (MESES[Number(resposta) - 1] ?? resposta) : resposta;
}

const pessoaDe = (estado: EstadoPublico, id: string): PessoaPublica | undefined =>
  estado.pessoas.find((p) => p.id === id);

/** "a Bianca", "a Bianca e o Lucas", "a Bianca, o Lucas e a Talita". */
function juntar(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** A foto vem primeiro. Se o endereço não abrir como imagem, ela simplesmente não aparece. */
function Imagem({ endereco }: { endereco: string | null }) {
  const [falhou, setFalhou] = useState(false);
  if (endereco === null || falhou) return null;
  return <img className="imagem" src={endereco} alt="" referrerPolicy="no-referrer" onError={() => setFalhou(true)} />;
}

/** O jeito de responder de cada tipo de pergunta. `valor` é o rascunho, ainda não enviado. */
function Entrada(props: { pergunta: PerguntaPublica; valor: string; mudar(valor: string): void }) {
  const { pergunta, valor, mudar } = props;
  if (pergunta.tipo === "mes") {
    // Um seletor só: no celular abre a lista de meses do próprio aparelho.
    return (
      <select
        className={valor === "" ? "campo seletor vazio" : "campo seletor"}
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        aria-label="Escolha o mês"
      >
        <option value="" disabled>
          Escolha o mês
        </option>
        {MESES.map((mes, i) => (
          <option key={mes} value={String(i + 1)}>
            {mes}
          </option>
        ))}
      </select>
    );
  }
  if (pergunta.tipo === "opcoes") {
    return (
      <div className="opcoes" role="group" aria-label="Escolha uma opção">
        {(pergunta.opcoes ?? []).map((opcao) => (
          <button
            key={opcao}
            type="button"
            className="opcao"
            aria-pressed={valor === opcao}
            onClick={() => mudar(opcao)}
          >
            {opcao}
          </button>
        ))}
      </div>
    );
  }
  return (
    <input
      className="campo"
      type="text"
      value={valor}
      onChange={(e) => mudar(e.target.value)}
      maxLength={TAMANHO_DA_RESPOSTA}
      placeholder="Digite sua resposta"
      aria-label="Sua resposta"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="send"
    />
  );
}

function Placar({ estado, quiz }: { estado: EstadoPublico; quiz: QuizPublico }) {
  const maior = quiz.placar[0]?.pontos ?? 0;
  return (
    <ol className="placar">
      {quiz.placar.map((linha, i) => {
        const p = pessoaDe(estado, linha.pessoa);
        if (p === undefined) return null;
        // Quem tem os mesmos pontos divide a mesma posição.
        const posicao = quiz.placar.findIndex((l) => l.pontos === linha.pontos) + 1;
        return (
          <li key={linha.pessoa} className={linha.pontos === maior && maior > 0 ? "primeiro" : undefined}>
            <span className="posicao">{posicao}º</span>
            <Avatar amuleto={p.amuleto} cor={p.cor} />
            <span className="nome">{p.nome}</span>
            <span className="pontos">
              {linha.pontos} {linha.pontos === 1 ? "acerto" : "acertos"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Quantos milissegundos faltam para a pergunta fechar. O servidor diz quanto falta na hora em que
 * manda a notícia, e a contagem segue daqui, sem depender da hora certa no relógio do celular.
 */
function useResta(restaMs: number | null): number | null {
  const [fim, setFim] = useState<number | null>(null);
  const [agora, setAgora] = useState(() => performance.now());
  useEffect(() => {
    setFim(restaMs === null ? null : performance.now() + restaMs);
    setAgora(performance.now());
    if (restaMs === null) return;
    const relogio = window.setInterval(() => setAgora(performance.now()), 200);
    return () => window.clearInterval(relogio);
  }, [restaMs]);
  return fim === null ? restaMs : Math.max(0, fim - agora);
}

/** O cronômetro da pergunta: os segundos que faltam e uma barra que esvazia. */
function Cronometro({ resta }: { resta: number }) {
  const segundos = Math.ceil(resta / 1000);
  const acabando = segundos <= 10;
  return (
    <div className={acabando ? "cronometro acabando" : "cronometro"} role="timer" aria-label={`Faltam ${segundos} segundos`}>
      <span className="trilho">
        <span className="barra" style={{ width: `${Math.min(100, (resta / TEMPO_POR_PERGUNTA_MS) * 100)}%` }} />
      </span>
      <b>{segundos}s</b>
    </div>
  );
}

/** A pergunta aberta: foto, pergunta e o jeito de responder. */
function Pergunta({ estado, quiz, agir }: Pedaco) {
  const resta = useResta(quiz.restaMs);
  const [rascunho, setRascunho] = useState("");
  const [trocando, setTrocando] = useState(false);
  const jogando = estado.pessoas.filter((p) => p.pronta).length;
  const respondida = quiz.minhaResposta !== null && !trocando;

  async function enviar(evento?: FormEvent): Promise<void> {
    evento?.preventDefault();
    if (rascunho.trim() === "") return;
    const resposta = await agir({ tipo: "quizResponder", resposta: rascunho.trim() });
    if (resposta.ok) setTrocando(false);
  }

  return (
    <form className="miolo" onSubmit={(e) => void enviar(e)}>
      {resta !== null && <Cronometro resta={resta} />}
      <Imagem endereco={quiz.pergunta.imagem} />
      <h2 className="enunciado">{quiz.pergunta.texto}</h2>

      {respondida ? (
        <>
          <div className="cartao" role="status">
            <small>Sua resposta</small>
            <b>{legivel(quiz.pergunta, quiz.minhaResposta as string)}</b>
          </div>
          <button
            type="button"
            className="link"
            onClick={() => {
              setRascunho(quiz.minhaResposta ?? "");
              setTrocando(true);
            }}
          >
            Trocar resposta
          </button>
        </>
      ) : (
        <Entrada pergunta={quiz.pergunta} valor={rascunho} mudar={setRascunho} />
      )}

      <p className="contagem" role="status">
        {quiz.responderam.length} de {jogando} já {quiz.responderam.length === 1 ? "respondeu" : "responderam"}
      </p>

      <div className="empurra">
        {respondida ? (
          <p className="espera">Resposta enviada. Esperando os outros…</p>
        ) : (
          <button type="submit" className="botao" disabled={rascunho.trim() === ""}>
            Responder
          </button>
        )}
      </div>
    </form>
  );
}

/** Quem acertou a rodada (nas perguntas de mês e de opções). */
function Acertaram({ estado, acertaram }: { estado: EstadoPublico; acertaram: string[] }) {
  if (acertaram.length === 0) return <p className="ninguem">Ninguém acertou esta.</p>;
  return (
    <div className="acertaram">
      {acertaram.map((id) => {
        const p = pessoaDe(estado, id);
        return (
          p && (
            <span key={id} className="quem">
              <Avatar amuleto={p.amuleto} cor={p.cor} />
              {p.nome}
            </span>
          )
        );
      })}
    </div>
  );
}

/**
 * Nas perguntas de digitar: o que cada pessoa escreveu. Quem conduz pode contar como certa uma
 * resposta que o app recusou (um apelido, uma palavra a mais), e voltar atrás.
 */
function Escritas({ estado, quiz, eu, agir }: Pedaco) {
  const escritas = quiz.escritas ?? [];
  const emBranco = estado.pessoas.filter((p) => p.pronta && !escritas.some((e) => e.pessoa === p.id));
  return (
    <ul className="escritas">
      {escritas.map((e) => {
        const p = pessoaDe(estado, e.pessoa);
        if (p === undefined) return null;
        return (
          <li key={e.pessoa} className={e.certa ? "certa" : undefined}>
            <Avatar amuleto={p.amuleto} cor={p.cor} />
            <span className="quem">
              <small>{p.nome}</small>
              <b>{e.resposta}</b>
            </span>
            <span className="marca">{e.validada ? "validada" : e.certa ? "certa" : "errada"}</span>
            {eu.conduz && (!e.certa || e.validada) && (
              <button
                type="button"
                className="botao-leve validar"
                onClick={() => void agir({ tipo: "quizValidar", pessoa: e.pessoa, vale: !e.validada })}
              >
                {e.validada ? "Desfazer" : "Contar como certa"}
              </button>
            )}
          </li>
        );
      })}
      {emBranco.map((p) => (
        <li key={p.id} className="branco">
          <Avatar amuleto={p.amuleto} cor={p.cor} />
          <span className="quem">
            <small>{p.nome}</small>
            <b>não respondeu</b>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A resposta revelada: a certa, como cada um se saiu e o placar. */
function Revelada({ estado, quiz, eu, agir }: Pedaco) {
  const acertaram = quiz.acertaram ?? [];
  const acertei = acertaram.includes(eu.id);
  const semResposta = quiz.minhaResposta === null;
  const quemConduz = estado.pessoas.find((p) => p.conduz);

  return (
    <div className="miolo">
      <Imagem endereco={quiz.pergunta.imagem} />
      <h2 className="enunciado">{quiz.pergunta.texto}</h2>

      {/* O destaque é o resultado de quem olha: verde só para quem acertou, vermelho para quem errou. */}
      <div className={acertei ? "resultado acertou" : "resultado errou"} role="status">
        <svg className="selo" viewBox="0 0 24 24" aria-hidden="true">
          <path d={acertei ? "M5 12.5l4.5 4.5L19 7.5" : "M6.5 6.5l11 11M17.5 6.5l-11 11"} />
        </svg>
        <span className="dizeres">
          <b>{acertei ? "Você acertou!" : semResposta ? "Ficou em branco" : "Você errou!"}</b>
          <small>
            {semResposta
              ? "Você não respondeu a tempo."
              : `Sua resposta: ${legivel(quiz.pergunta, quiz.minhaResposta as string)}`}
          </small>
        </span>
      </div>

      <div className="cartao">
        <small>Resposta certa</small>
        <b>{quiz.gabarito}</b>
      </div>

      {quiz.escritas !== null ? (
        <>
          <h3>O que cada um respondeu</h3>
          <Escritas estado={estado} quiz={quiz} eu={eu} agir={agir} />
        </>
      ) : (
        <>
          <h3>Quem acertou</h3>
          <Acertaram estado={estado} acertaram={acertaram} />
        </>
      )}

      <h3>Placar</h3>
      <Placar estado={estado} quiz={quiz} />

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "quizAvancar" })}>
            {quiz.ultima ? "Ver o resultado" : "Próxima pergunta"}
          </button>
        ) : (
          <p className="espera" role="status">
            Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} {quiz.ultima ? "mostrar o resultado" : "passar para a próxima"}
          </p>
        )}
      </div>
    </div>
  );
}

/** O resultado: quem ganhou (ou quem divide os pontos) e o placar final. */
function Fim({ estado, quiz, eu, agir }: Pedaco) {
  const vencedores = (quiz.vencedores ?? []).map((id) => pessoaDe(estado, id)).filter((p) => p !== undefined);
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
          ? "Ninguém respondeu nenhuma pergunta."
          : vencedores.length === 1
            ? `${comArtigoNoInicio(primeiro)} ganhou!`
            : `Empate! ${juntar([comArtigoNoInicio(primeiro), ...vencedores.slice(1).map(comArtigo)])} dividem os pontos da brincadeira.`}
      </p>

      <h3>Placar final</h3>
      <Placar estado={estado} quiz={quiz} />

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "quizEncerrar" })}>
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

interface Pedaco {
  estado: EstadoPublico;
  quiz: QuizPublico;
  eu: PessoaPublica;
  agir: PropsDeTela["agir"];
}

/** A partida da Retrospectiva 2026: todo mundo vê a mesma pergunta ao mesmo tempo, cada um no seu celular. */
export function Quiz({ estado, agir }: PropsDeTela) {
  const [encerrando, setEncerrando] = useState(false);
  const quiz = estado.quiz;
  const eu = euNaFesta(estado);
  const passo = quiz === null ? "" : `${quiz.rodada}-${quiz.etapa}`;

  // Cada pergunta, cada resposta revelada e o resultado começam do alto da página.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [passo]);

  if (quiz === null || eu === undefined) return null;
  const pedaco: Pedaco = { estado, quiz, eu, agir };

  return (
    <main className="tela quiz">
      <div className="topo">
        <Marca tamanho="pequena" />
        {eu.conduz && quiz.etapa !== "fim" && (
          <button type="button" className="botao-leve" onClick={() => setEncerrando(true)}>
            Encerrar
          </button>
        )}
      </div>

      {quiz.etapa !== "fim" && (
        <span className="andamento">
          {quiz.desempate ? `Desempate · pergunta ${quiz.rodada}` : `Pergunta ${quiz.rodada} de ${quiz.previstas}`}
        </span>
      )}

      {quiz.etapa === "pergunta" && <Pergunta key={passo} {...pedaco} />}
      {quiz.etapa === "resposta" && <Revelada key={passo} {...pedaco} />}
      {quiz.etapa === "fim" && <Fim {...pedaco} />}

      <Folha aberta={encerrando} aoFechar={() => setEncerrando(false)} rotulo="Encerrar a brincadeira">
        <h3>Encerrar a brincadeira?</h3>
        <p>A partida acaba agora para todo mundo, sem resultado.</p>
        <div className="acoes">
          <button
            type="button"
            className="botao perigo"
            onClick={() => {
              setEncerrando(false);
              void agir({ tipo: "quizEncerrar" });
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

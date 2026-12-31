import { useEffect, useState, type FormEvent } from "react";
import { PASSO_DO_LANCE, TEMPO_POR_LANCE_MS, cartaDoLeilao, type CartaId, type LeilaoPublico } from "../../compartilhado/leilao";
import type { EstadoPublico, PessoaPublica } from "../../compartilhado/tipos";
import { Avatar } from "../pecas/Avatar";
import { Foto } from "../pecas/Foto";
import { CartaDoLeilao } from "../pecas/CartaDoLeilao";
import { Cronometro, useResta } from "../pecas/Cronometro";
import { Folha } from "../pecas/Folha";
import { Marca } from "../pecas/Marca";
import { comArtigo, comArtigoNoInicio, emCartas, emPontos, empataram, empateCom, faltamCartas, juntar, reais } from "../textos";
import { euNaFesta, type PropsDeTela } from "./tipos";

const pessoaDe = (estado: EstadoPublico, id: string): PessoaPublica | undefined =>
  estado.pessoas.find((p) => p.id === id);

const somaDosPontos = (cartas: CartaId[]): number => cartas.reduce((soma, id) => soma + cartaDoLeilao(id).pontos, 0);

interface Pedaco {
  estado: EstadoPublico;
  leilao: LeilaoPublico;
  eu: PessoaPublica;
  agir: PropsDeTela["agir"];
}

/** Em que carta estamos. */
function Andamento({ leilao }: { leilao: LeilaoPublico }) {
  return (
    <span className="andamento">
      Carta {leilao.rodada} de {leilao.total} · {faltamCartas(leilao.rodada, leilao.total)}
    </span>
  );
}

/** Quantas cartas os outros jogadores têm: todo mundo vê a quantidade, nunca quais são. */
function Mesa({ estado, leilao, eu }: Omit<Pedaco, "agir">) {
  const outros = leilao.jogadores
    .filter((id) => id !== eu.id)
    .map((id) => pessoaDe(estado, id))
    .filter((p) => p !== undefined);
  if (outros.length === 0) return null;
  return (
    <ul className="mesa" aria-label="Quantas cartas os outros têm">
      <li className="rotulo" aria-hidden="true">
        Cartas dos outros
      </li>
      {outros.map((p) => {
        const quantas = leilao.quantasCartas[p.id] ?? 0;
        return (
          <li key={p.id} aria-label={`${comArtigoNoInicio(p)} tem ${emCartas(quantas)}`}>
            <Foto pessoa={p} classe="fotinho" />
            <b aria-hidden="true">{quantas}</b>
          </li>
        );
      })}
    </ul>
  );
}

/** A carteira de quem olha: o saldo e as cartas, que só aparecem neste celular. */
function Carteira({ estado, leilao, eu }: Omit<Pedaco, "agir">) {
  const [aberta, setAberta] = useState(false);
  if (leilao.meuSaldo === null) return null;
  const cartas = leilao.minhasCartas;
  return (
    <>
      <button type="button" className="carteira" onClick={() => setAberta(true)}>
        <span>
          <small>Seu saldo</small>
          <b>{reais(leilao.meuSaldo)}</b>
        </span>
        <span>
          <small>Suas cartas</small>
          <b>
            {cartas.length} · {emPontos(somaDosPontos(cartas))}
          </b>
        </span>
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} rotulo="Suas cartas" alta>
        <h3>Suas cartas</h3>
        {cartas.length === 0 ? (
          <p>Você ainda não arrematou nenhuma carta.</p>
        ) : (
          <>
            <p>
              {cartas.length === 1 ? "Uma carta" : `${cartas.length} cartas`}, {emPontos(somaDosPontos(cartas))} no
              total. Só você vê isto.
            </p>
            <ul className="baralho">
              {cartas.map((id) => (
                <li key={id}>
                  <CartaDoLeilao id={id} />
                </li>
              ))}
            </ul>
          </>
        )}
        <h4>Quantas cartas cada um tem</h4>
        <ul className="contagens">
          {leilao.jogadores.map((id) => {
            const p = pessoaDe(estado, id);
            if (p === undefined) return null;
            return (
              <li key={id}>
                <Foto pessoa={p} classe="fotinho" />
                <span>{id === eu.id ? `${p.nome} (você)` : p.nome}</span>
                <b>{emCartas(leilao.quantasCartas[id] ?? 0)}</b>
              </li>
            );
          })}
        </ul>
        <div className="acoes">
          <button type="button" className="botao" onClick={() => setAberta(false)}>
            Voltar
          </button>
        </div>
      </Folha>
    </>
  );
}

/** A carta em leilão: o tempo correndo e o lance secreto de cada um. No empate, só os empatados dão lance de novo. */
function Lance({ estado, leilao, eu, agir }: Pedaco) {
  const resta = useResta(leilao.restaMs);
  const desempate = leilao.desempate;
  /** No desempate ninguém oferece menos do que o valor em que empatou. */
  const piso = desempate?.valor ?? 0;
  const [rascunho, setRascunho] = useState(desempate === null ? "" : String(piso));
  const [trocando, setTrocando] = useState(false);
  const carta = cartaDoLeilao(leilao.carta as CartaId);
  const azar = carta.pontos < 0;
  const saldo = leilao.meuSaldo;
  const jogo = saldo !== null;
  /** Dá lance agora: todo jogador ou, no desempate, só quem empatou. */
  const naDisputa = jogo && (desempate === null || desempate.entre.includes(eu.id));
  const dado = leilao.deramLance.includes(eu.id) && !trocando;
  const valor = rascunho === "" ? null : Number(rascunho);
  const erro =
    valor === null || saldo === null
      ? null
      : valor > saldo
        ? `Você só tem ${reais(saldo)}.`
        : valor % PASSO_DO_LANCE !== 0
          ? `Os lances vão de ${PASSO_DO_LANCE} em ${PASSO_DO_LANCE}.`
          : valor < piso
            ? `No desempate, o lance não pode ser menor que ${reais(piso)}.`
            : null;
  /** De quem se espera um lance agora, entre os presentes: é por eles que quem conduz espera. */
  const esperados = (desempate?.entre ?? leilao.jogadores).filter((id) => pessoaDe(estado, id)?.pronta);
  const todosDeram = esperados.length > 0 && esperados.every((id) => leilao.deramLance.includes(id));
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  /** Os empatados, pelo nome, sem quem olha. */
  const rivais = (desempate?.entre ?? [])
    .filter((id) => id !== eu.id)
    .map((id) => pessoaDe(estado, id))
    .filter((p) => p !== undefined);

  async function enviar(evento?: FormEvent): Promise<void> {
    evento?.preventDefault();
    if (valor === null || erro !== null) return;
    const resposta = await agir({ tipo: "leilaoLance", valor });
    if (resposta.ok) setTrocando(false);
  }

  /** Soma ao rascunho sem passar do saldo. */
  const somar = (quanto: number): void => setRascunho(String(Math.min(saldo ?? 0, (valor ?? piso) + quanto)));

  /** A explicação da vez: a regra da carta ou, no empate, o que os empatados têm de fazer. */
  const regra =
    desempate === null
      ? azar
        ? "Carta de azar: o MENOR lance fica com ela. Quem escapa paga o que ofereceu."
        : "O maior lance leva a carta e paga."
      : naDisputa
        ? `Empate em ${reais(piso)} ${empateCom(rivais)}! ${
            azar ? "Aumente para escapar: o MENOR lance fica com a carta." : "Aumente o lance para levar a carta."
          } Se ninguém aumentar, o sorteio decide.`
        : `${empataram(rivais)} em ${reais(piso)} e estão dando novos lances.`;

  /** No empate, o aviso para quem ficou de fora dele: [cor do bloco, título, detalhe]. */
  const aviso: ["acertou" | "sua", string, string] | null =
    desempate === null || naDisputa || !jogo
      ? null
      : azar
        ? [
            "acertou",
            "Você escapou!",
            (leilao.meuLance ?? 0) > 0 ? `Vai pagar ${reais(leilao.meuLance ?? 0)} para se livrar.` : "E nem vai pagar nada.",
          ]
        : ["sua", "Você não levou", "Seu dinheiro continua com você."];

  return (
    <form className={desempate === null ? "miolo" : "miolo desempate"} onSubmit={(e) => void enviar(e)}>
      <div className="vez">
        <Andamento leilao={leilao} />
        {resta !== null && <Cronometro resta={resta} total={TEMPO_POR_LANCE_MS} alerta={10} />}
      </div>
      <CartaDoLeilao id={carta.id} tamanho="grande" />
      <p className={desempate !== null ? "regra empate" : azar ? "regra azar" : "regra"}>{regra}</p>

      {aviso !== null && (
        <div className={`resultado ${aviso[0]}`} role="status">
          <svg className="selo" viewBox="0 0 24 24" aria-hidden="true">
            <path d={aviso[0] === "acertou" ? "M5 12.5l4.5 4.5L19 7.5" : "M6 12h12"} />
          </svg>
          <span className="dizeres">
            <b>{aviso[1]}</b>
            <small>{aviso[2]}</small>
          </span>
        </div>
      )}

      {!jogo ? (
        <p className="espera">Você entrou depois que o leilão começou, então só assiste a esta brincadeira.</p>
      ) : !naDisputa ? null : dado ? (
        <div className="cartao meu">
          <span role="status">
            <small>Seu lance</small>
            <b>{reais(leilao.meuLance ?? 0)}</b>
          </span>
          <button
            type="button"
            className="link"
            onClick={() => {
              setRascunho(String(leilao.meuLance ?? ""));
              setTrocando(true);
            }}
          >
            Trocar lance
          </button>
        </div>
      ) : (
        <>
          <label className="lance">
            <span aria-hidden="true">R$</span>
            <input
              className="campo"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={rascunho}
              placeholder="0"
              aria-label="Seu lance, em reais"
              autoComplete="off"
              enterKeyHint="send"
              // Só algarismos, sem zeros à esquerda.
              onChange={(e) => setRascunho(e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 7))}
            />
          </label>
          <div className="atalhos">
            <button type="button" onClick={() => setRascunho(String(piso))}>
              {desempate === null ? "Zero" : "Manter"}
            </button>
            {[5, 50, 100].map((quanto) => (
              <button key={quanto} type="button" onClick={() => somar(quanto)}>
                +{quanto}
              </button>
            ))}
            <button type="button" onClick={() => setRascunho(String(saldo))}>
              Tudo
            </button>
          </div>
          {erro !== null && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
        </>
      )}

      <div className="empurra">
        {/* Enquanto a pessoa digita, a contagem sai, para o lance caber na tela sem rolar. */}
        {(dado || !naDisputa) && (
          <p className="contagem" role="status">
            {leilao.deramLance.length} de {esperados.length} já {leilao.deramLance.length === 1 ? "deu" : "deram"} lance
          </p>
        )}
        {naDisputa && !dado ? (
          <button type="submit" className="botao" disabled={valor === null || erro !== null}>
            Dar lance
          </button>
        ) : eu.conduz ? (
          <button
            type="button"
            className="botao"
            disabled={!todosDeram}
            onClick={() => void agir({ tipo: "leilaoRevelar" })}
          >
            Revelar os lances
          </button>
        ) : (
          <p className="espera" role="status">
            {todosDeram
              ? `Todos deram lance. Esperando ${quemConduz ? comArtigo(quemConduz) : "quem conduz"} revelar…`
              : naDisputa
                ? "Lance guardado. Esperando os outros…"
                : desempate !== null
                  ? "Esperando o desempate…"
                  : "Esperando os lances…"}
          </p>
        )}
      </div>
    </form>
  );
}

/** Os lances revelados: quem ficou com a carta, quanto cada um pagou e como ficou quem olha. */
function Revelada({ estado, leilao, eu, agir }: Pedaco) {
  const carta = cartaDoLeilao(leilao.carta as CartaId);
  const azar = carta.pontos < 0;
  const arremate = leilao.arremate;
  if (arremate === null) return null;
  const dono = arremate.dono === null ? undefined : pessoaDe(estado, arremate.dono);
  const meu = arremate.lances.find((l) => l.pessoa === eu.id);
  const souDono = arremate.dono === eu.id;
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const ultima = leilao.rodada >= leilao.total;
  const doDono = arremate.lances.find((l) => l.pessoa === arremate.dono);

  /** O que aconteceu com quem olha: [bom, ruim ou nem um nem outro, título, detalhe]. */
  const comigo: ["acertou" | "errou" | "sua", string, string] | null =
    meu === undefined || arremate.dono === null
      ? null
      : azar
        ? souDono
          ? ["errou", "A carta ficou com você!", `${emPontos(carta.pontos)}, mas você não pagou nada.`]
          : ["acertou", "Você escapou!", meu.pagou > 0 ? `Pagou ${reais(meu.pagou)} para se livrar.` : "E nem pagou nada."]
        : souDono
          ? ["acertou", "Você levou!", `${reais(meu.pagou)} saíram do seu saldo.`]
          : // Não levar uma carta não é erro: o dinheiro continua no bolso.
            ["sua", "Você não levou", "Seu dinheiro continua com você."];

  return (
    <div className="miolo">
      <div className="vez">
        <Andamento leilao={leilao} />
      </div>
      <CartaDoLeilao id={carta.id} tamanho="grande" />

      <p className="manchete" role="status">
        {dono === undefined
          ? "Ninguém quis esta carta."
          : azar
            ? `${comArtigoNoInicio(dono)} ficou com a carta.`
            : `${comArtigoNoInicio(dono)} levou por ${reais(doDono?.valor ?? 0)}!`}
      </p>
      {arremate.sorteio ? (
        <p className="sorteio">Ninguém aumentou o lance no desempate, e o sorteio decidiu.</p>
      ) : (
        arremate.desempates > 0 && (
          <p className="sorteio">
            Decidido {arremate.desempates === 1 ? "no desempate" : `depois de ${arremate.desempates} desempates`}.
          </p>
        )
      )}

      {comigo !== null && (
        <div className={`resultado ${comigo[0]}`} role="status">
          <svg className="selo" viewBox="0 0 24 24" aria-hidden="true">
            <path d={{ acertou: "M5 12.5l4.5 4.5L19 7.5", errou: "M6.5 6.5l11 11M17.5 6.5l-11 11", sua: "M6 12h12" }[comigo[0]]} />
          </svg>
          <span className="dizeres">
            <b>{comigo[1]}</b>
            <small>{comigo[2]}</small>
          </span>
        </div>
      )}

      <h3>Os lances</h3>
      <ul className="lances">
        {arremate.lances.map((l) => {
          const p = pessoaDe(estado, l.pessoa);
          if (p === undefined) return null;
          const ficou = l.pessoa === arremate.dono;
          return (
            <li key={l.pessoa} className={ficou ? (azar ? "ficou azar" : "ficou") : undefined}>
              <Avatar amuleto={p.amuleto} cor={p.cor} />
              <span className="quem">
                <b>{p.nome}</b>
                <small>
                  {ficou
                    ? azar
                      ? "ficou com a carta, sem pagar"
                      : `levou e pagou ${reais(l.pagou)}`
                    : l.pagou > 0
                      ? `pagou ${reais(l.pagou)} para escapar`
                      : "não pagou nada"}
                </small>
              </span>
              <span className="valor">
                {l.emBranco ? "sem lance" : reais(l.valor)}
                <small>tem {emCartas(leilao.quantasCartas[l.pessoa] ?? 0)}</small>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "leilaoAvancar" })}>
            {ultima ? "Ver o resultado" : "Próxima carta"}
          </button>
        ) : (
          <p className="espera" role="status">
            Esperando {quemConduz ? comArtigo(quemConduz) : "quem conduz"} {ultima ? "mostrar o resultado" : "abrir a próxima carta"}
          </p>
        )}
      </div>
    </div>
  );
}

/** O resultado: quem ficou de fora por ter menos dinheiro, quem ganhou e o que cada um arrematou. */
function Fim({ estado, leilao, eu, agir }: Pedaco) {
  const vencedores = (leilao.vencedores ?? []).map((id) => pessoaDe(estado, id)).filter((p) => p !== undefined);
  const primeiro = vencedores[0];
  const quemConduz = estado.pessoas.find((p) => p.conduz);
  const fora = (leilao.final ?? [])
    .filter((l) => l.eliminada)
    .map((l) => pessoaDe(estado, l.pessoa))
    .filter((p) => p !== undefined);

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
          ? "O leilão terminou sem vencedor."
          : vencedores.length === 1
            ? `${comArtigoNoInicio(primeiro)} ganhou!`
            : `Empate! ${juntar([comArtigoNoInicio(primeiro), ...vencedores.slice(1).map(comArtigo)])} dividem os pontos da brincadeira.`}
      </p>

      {fora.length > 0 && (
        <p className="sorteio">
          {juntar([comArtigoNoInicio(fora[0] as PessoaPublica), ...fora.slice(1).map(comArtigo)])}{" "}
          {fora.length === 1 ? "ficou" : "ficaram"} de fora por terminar com menos dinheiro.
        </p>
      )}

      <h3>Como cada um terminou</h3>
      <ul className="final">
        {(leilao.final ?? []).map((linha) => {
          const p = pessoaDe(estado, linha.pessoa);
          if (p === undefined) return null;
          const venceu = (leilao.vencedores ?? []).includes(linha.pessoa);
          return (
            <li key={linha.pessoa} className={linha.eliminada ? "fora" : venceu ? "venceu" : undefined}>
              <Avatar amuleto={p.amuleto} cor={p.cor} />
              <span className="quem">
                <b>{p.nome}</b>
                <small>
                  {emPontos(linha.pontos)} · sobrou {reais(linha.saldo)}
                </small>
              </span>
              {linha.eliminada && <span className="marca">fora: menos dinheiro</span>}
              {linha.cartas.length > 0 && (
                <span className="cartas">
                  {linha.cartas.map((id) => (
                    <CartaDoLeilao key={id} id={id} tamanho="mini" />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="empurra">
        {eu.conduz ? (
          <button type="button" className="botao" onClick={() => void agir({ tipo: "leilaoEncerrar" })}>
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

/** O Leilão da Sorte: todo mundo vê a mesma carta e dá o seu lance em segredo, cada um no seu celular. */
export function Leilao({ estado, agir }: PropsDeTela) {
  const [encerrando, setEncerrando] = useState(false);
  const leilao = estado.leilao;
  const eu = euNaFesta(estado);
  // Cada rodada de desempate é um passo novo: o campo do lance recomeça.
  const passo = leilao === null ? "" : `${leilao.rodada}-${leilao.etapa}-${leilao.desempate?.numero ?? 0}`;

  // Cada carta, cada revelação e o resultado começam do alto da página.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [passo]);

  if (leilao === null || eu === undefined) return null;
  const pedaco: Pedaco = { estado, leilao, eu, agir };

  return (
    <main className="tela quiz leilao">
      <div className="topo">
        <Marca tamanho="pequena" />
        {eu.conduz && leilao.etapa !== "fim" && (
          <button type="button" className="botao-leve" onClick={() => setEncerrando(true)}>
            Encerrar
          </button>
        )}
      </div>

      {leilao.etapa !== "fim" && (
        <>
          <Carteira estado={estado} leilao={leilao} eu={eu} />
          <Mesa estado={estado} leilao={leilao} eu={eu} />
        </>
      )}

      {leilao.etapa === "lance" && <Lance key={passo} {...pedaco} />}
      {leilao.etapa === "revelar" && <Revelada key={passo} {...pedaco} />}
      {leilao.etapa === "fim" && <Fim {...pedaco} />}

      <Folha aberta={encerrando} aoFechar={() => setEncerrando(false)} rotulo="Encerrar a brincadeira">
        <h3>Encerrar a brincadeira?</h3>
        <p>O leilão acaba agora para todo mundo, sem resultado.</p>
        <div className="acoes">
          <button
            type="button"
            className="botao perigo"
            onClick={() => {
              setEncerrando(false);
              void agir({ tipo: "leilaoEncerrar" });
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

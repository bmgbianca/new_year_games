import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Acao, Fase, PessoaPublica, Resposta } from "../../compartilhado/tipos";
import { Avatar } from "../pecas/Avatar";
import { Folha } from "../pecas/Folha";
import { ehEstaMaquina, enderecoDoQr } from "../endereco";
import { comArtigo, deFulano } from "../textos";

type Vista = "menu" | "qr" | "recomecar" | "liberar";

/** Com a página aberta em localhost, pergunta ao servidor o IP do computador na rede; senão (ou se falhar), null. */
async function ipDoComputador(): Promise<string | null> {
  if (!ehEstaMaquina(window.location.hostname)) return null;
  try {
    const resposta = await fetch("/api/ip-da-rede");
    if (!resposta.ok) return null;
    const { ip } = (await resposta.json()) as { ip?: unknown };
    return typeof ip === "string" && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : null;
  } catch {
    return null;
  }
}

function QrDaFesta({ chave }: { chave: string }) {
  const [pronto, setPronto] = useState<{ imagem: string; link: string } | null>(null);
  useEffect(() => {
    let vale = true;
    void (async () => {
      // Um celular não chega em "localhost": o QR code leva o IP do computador na rede.
      const link = enderecoDoQr(window.location, await ipDoComputador(), chave);
      const imagem = await QRCode.toDataURL(link, { width: 480, margin: 1, errorCorrectionLevel: "M" });
      if (vale) setPronto({ imagem, link });
    })();
    return () => {
      vale = false;
    };
  }, [chave]);
  if (pronto === null) return <p>Montando o QR code…</p>;
  const { host, hostname } = new URL(pronto.link);
  return (
    <>
      <img className="qr" src={pronto.imagem} alt="QR code da festa" />
      <p className="endereco">{host}</p>
      {ehEstaMaquina(hostname) && (
        <p className="so-aqui" role="status">
          Este QR code aponta para localhost: só abre neste computador. Confira se o wifi está ligado.
        </p>
      )}
    </>
  );
}

/**
 * O que só quem conduz a festa vê: o QR code de entrada, liberar o lugar de um jogador, voltar todos
 * para a sala e recomeçar.
 */
export function MenuConduzir(props: {
  aberto: boolean;
  aoFechar(): void;
  fase: Fase;
  chave: string | null;
  /** Todas as pessoas da festa, e quem sou eu (o próprio lugar não se libera por aqui). */
  pessoas: PessoaPublica[];
  voce: string | null;
  agir(acao: Acao): Promise<Resposta>;
}) {
  const [vista, setVista] = useState<Vista>("menu");
  /** O jogador escolhido para ter o lugar liberado, à espera da confirmação. */
  const [liberando, setLiberando] = useState<string | null>(null);
  const comLugar = props.pessoas.filter((p) => p.entrou && p.id !== props.voce);
  // Se a pessoa saiu sozinha enquanto a confirmação estava aberta, não há mais o que liberar.
  const paraLiberar = comLugar.find((p) => p.id === liberando) ?? null;
  const fechar = () => {
    setVista("menu");
    setLiberando(null);
    props.aoFechar();
  };
  const enviar = (acao: Acao) => {
    fechar();
    void props.agir(acao);
  };

  return (
    <Folha aberta={props.aberto} aoFechar={fechar} rotulo="Conduzir a festa" alta>
      {vista === "menu" && (
        <>
          <h3>Conduzir a festa</h3>
          <div className="acoes">
            {props.chave !== null && (
              <button type="button" className="botao" onClick={() => setVista("qr")}>
                Mostrar QR code
              </button>
            )}
            <button type="button" className="botao-leve largo" onClick={() => setVista("liberar")}>
              Liberar o lugar de um jogador
            </button>
            {props.fase === "hub" && (
              <button type="button" className="botao-leve largo" onClick={() => enviar({ tipo: "fecharHub" })}>
                Voltar todos para a sala
              </button>
            )}
            <button type="button" className="botao-leve largo" onClick={() => setVista("recomecar")}>
              Recomeçar a festa
            </button>
            <button type="button" className="link" onClick={fechar}>
              Fechar
            </button>
          </div>
        </>
      )}

      {vista === "qr" && props.chave !== null && (
        <>
          <h3>Aponte a câmera para entrar</h3>
          <QrDaFesta chave={props.chave} />
          <div className="acoes">
            <button type="button" className="botao" onClick={() => setVista("menu")}>
              Voltar
            </button>
          </div>
        </>
      )}

      {vista === "liberar" && paraLiberar === null && (
        <>
          <h3>Liberar o lugar de quem?</h3>
          {comLugar.length === 0 ? (
            <p>Nenhum outro jogador entrou ainda.</p>
          ) : (
            <>
              <p>Para quem perdeu o celular ou ficou sem bateria e precisa entrar por outro aparelho.</p>
              <ul className="lista-gente liberar">
                {comLugar.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pessoa" onClick={() => setLiberando(p.id)}>
                      <Avatar amuleto={p.amuleto} cor={p.cor} />
                      <span className="quem">
                        <span className="nome">{p.nome}</span>
                      </span>
                      {p.ausente && <span className="etiqueta neutra">ausente</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="acoes">
            <button type="button" className="botao-leve largo" onClick={() => setVista("menu")}>
              Voltar
            </button>
          </div>
        </>
      )}

      {vista === "liberar" && paraLiberar !== null && (
        <>
          <h3>Liberar o lugar {deFulano(paraLiberar)}?</h3>
          <p>
            O celular em que {comArtigo(paraLiberar)} entrou volta para as fotos, e o lugar fica livre para entrar por
            outro aparelho, escolhendo amuleto e cor de novo. Os pontos já feitos nas brincadeiras continuam.
          </p>
          <div className="acoes">
            <button
              type="button"
              className="botao perigo"
              onClick={() => enviar({ tipo: "liberarLugar", pessoa: paraLiberar.id })}
            >
              Liberar o lugar
            </button>
            <button type="button" className="botao-leve largo" onClick={() => setLiberando(null)}>
              Cancelar
            </button>
          </div>
        </>
      )}

      {vista === "recomecar" && (
        <>
          <h3>Recomeçar a festa?</h3>
          <p>Isso apaga tudo e devolve todos à primeira tela.</p>
          <div className="acoes">
            <button type="button" className="botao perigo" onClick={() => enviar({ tipo: "recomecar" })}>
              Recomeçar
            </button>
            <button type="button" className="botao-leve largo" onClick={() => setVista("menu")}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </Folha>
  );
}

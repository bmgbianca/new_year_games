import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Acao, Fase, Resposta } from "../../compartilhado/tipos";
import { Folha } from "../pecas/Folha";

type Vista = "menu" | "qr" | "recomecar";

function QrDaFesta({ chave }: { chave: string }) {
  const [imagem, setImagem] = useState<string | null>(null);
  useEffect(() => {
    let vale = true;
    const link = `${window.location.origin}/#k=${encodeURIComponent(chave)}`;
    void QRCode.toDataURL(link, { width: 480, margin: 1, errorCorrectionLevel: "M" }).then((dados) => {
      if (vale) setImagem(dados);
    });
    return () => {
      vale = false;
    };
  }, [chave]);
  return imagem === null ? <p>Montando o QR code…</p> : <img className="qr" src={imagem} alt="QR code da festa" />;
}

/** O que só quem conduz a festa vê: o QR code de entrada, voltar todos para a sala e recomeçar. */
export function MenuConduzir(props: {
  aberto: boolean;
  aoFechar(): void;
  fase: Fase;
  chave: string | null;
  agir(acao: Acao): Promise<Resposta>;
}) {
  const [vista, setVista] = useState<Vista>("menu");
  const fechar = () => {
    setVista("menu");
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

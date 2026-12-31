import { useState, type CSSProperties } from "react";
import type { PessoaPublica } from "../../compartilhado/tipos";

/** A foto de rosto de uma pessoa, redonda. Sem foto (ou se ela não abrir), fica a inicial do nome. */
export function Foto(props: { pessoa: Pick<PessoaPublica, "foto" | "nome">; estilo?: CSSProperties; classe?: string }) {
  const { pessoa } = props;
  const [falhou, setFalhou] = useState(false);
  return (
    <span className={props.classe ?? "foto"} style={props.estilo}>
      {pessoa.foto !== null && !falhou ? (
        <img src={`/fotos/${pessoa.foto}`} alt="" onError={() => setFalhou(true)} />
      ) : (
        pessoa.nome.charAt(0)
      )}
    </span>
  );
}

import type { ReactNode } from "react";
import { sabeTransitar } from "../transicao";

/** O item escolhido (foto, amuleto ou cor), grande e sozinho no meio da tela, com o nome embaixo. */
export function Escolha(props: { nome: string; detalhe?: string; children: ReactNode }) {
  return (
    <div className={sabeTransitar() ? "escolha" : "escolha crescer"} role="status">
      {props.children}
      <span className="nome">{props.nome}</span>
      {props.detalhe !== undefined && <span className="detalhe">{props.detalhe}</span>}
    </div>
  );
}

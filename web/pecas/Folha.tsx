import { useEffect, useRef, type ReactNode } from "react";

/** A folha que sobe do rodapé: detalhes de uma brincadeira e pedidos de confirmação. */
export function Folha(props: { aberta: boolean; aoFechar(): void; rotulo: string; alta?: boolean; children: ReactNode }) {
  const { aberta, aoFechar } = props;
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberta) return;
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.querySelector<HTMLElement>("button")?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      antes?.focus?.();
    };
  }, [aberta, aoFechar]);

  if (!aberta) return null;
  return (
    <div
      className="fundo-folha"
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      <div
        className={props.alta ? "folha alta" : "folha"}
        role="dialog"
        aria-modal="true"
        aria-label={props.rotulo}
        ref={caixa}
      >
        <div className="alca" />
        {props.children}
      </div>
    </div>
  );
}

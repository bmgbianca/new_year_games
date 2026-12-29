import { Marca } from "../pecas/Marca";

/** Quem abre o endereço sem o QR code não vê nome nem foto de ninguém. */
export function SemChave() {
  return (
    <main className="tela meio">
      <Marca tamanho="grande" />
      <p className="texto">Peça o QR code para quem está organizando a festa.</p>
    </main>
  );
}

export function Carregando() {
  return (
    <main className="tela meio">
      <Marca tamanho="grande" />
      <p className="texto" role="status">
        Conectando…
      </p>
    </main>
  );
}

import type { LinhaDoPlacar } from "../../compartilhado/quiz";
import type { EstadoPublico } from "../../compartilhado/tipos";
import { Avatar } from "./Avatar";

/** O placar de uma brincadeira: quem tem os mesmos pontos divide a posição, e o primeiro lugar ganha destaque. */
export function Placar({ estado, placar }: { estado: EstadoPublico; placar: LinhaDoPlacar[] }) {
  const maior = placar[0]?.pontos ?? 0;
  return (
    <ol className="placar">
      {placar.map((linha) => {
        const p = estado.pessoas.find((x) => x.id === linha.pessoa);
        if (p === undefined) return null;
        const posicao = placar.findIndex((l) => l.pontos === linha.pontos) + 1;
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

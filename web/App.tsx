import { useFesta } from "./conexao";
import { telaAtual } from "./tela";
import { SemChave } from "./telas/SemChave";

export function App() {
  const { situacao, estado } = useFesta();
  const tela = telaAtual(situacao, estado, { passo: "amuleto", editando: false });
  if (tela === "sem-chave") return <SemChave />;
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", fontSize: 20, padding: 24 }}>
      <h1>{tela}</h1>
      <p>{situacao}</p>
    </main>
  );
}

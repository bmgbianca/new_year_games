import { useEffect, useRef, useState } from "react";
import { CORES } from "../compartilhado/catalogo";
import type { Acao, Resposta } from "../compartilhado/tipos";
import { useFesta } from "./conexao";
import { Confete, type ConfeteRef } from "./pecas/Confete";
import { localInicial, telaAtual, type Local } from "./tela";
import { Amuleto } from "./telas/Amuleto";
import { Cor } from "./telas/Cor";
import { Hub } from "./telas/Hub";
import { MenuConduzir } from "./telas/MenuConduzir";
import { Quem } from "./telas/Quem";
import { Quiz } from "./telas/Quiz";
import { Leilao } from "./telas/Leilao";
import { Resolucoes } from "./telas/Resolucoes";
import { Sala } from "./telas/Sala";
import { Carregando, SemChave } from "./telas/SemChave";
import { euNaFesta, type PropsDeTela } from "./telas/tipos";

const NO_COMECO: Local = { passo: "amuleto", editando: false };

export function App() {
  const { situacao, estado, chave, agir } = useFesta();
  const [local, setLocal] = useState<Local | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [conduzindo, setConduzindo] = useState(false);
  const confete = useRef<ConfeteRef>(null);

  // Na primeira notícia do servidor, retoma o passo em que a pessoa estava (recarregou a página).
  if (local === null && estado !== null) setLocal(localInicial(estado));
  const localAtual = local ?? NO_COMECO;
  const tela = telaAtual(situacao, estado, localAtual);
  // Com as brincadeiras abertas ninguém edita o avatar; ao voltar para a sala, a edição não ressurge.
  if ((tela === "hub" || tela === "quiz" || tela === "resolucoes" || tela === "leilao") && localAtual.editando) setLocal({ ...localAtual, editando: false });

  const eu = estado === null ? undefined : euNaFesta(estado);
  const minhaCor = CORES.find((c) => c.id === eu?.cor);
  useEffect(() => {
    const raiz = document.documentElement.style;
    if (minhaCor) {
      raiz.setProperty("--minha", minhaCor.hex);
      raiz.setProperty("--minha-texto", minhaCor.texto);
    } else {
      raiz.removeProperty("--minha");
      raiz.removeProperty("--minha-texto");
    }
  }, [minhaCor]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tela]);

  useEffect(() => {
    if (aviso === null) return;
    const relogio = window.setTimeout(() => setAviso(null), 3000);
    return () => window.clearTimeout(relogio);
  }, [aviso]);

  async function agirDaqui(acao: Acao): Promise<Resposta> {
    const resposta = await agir(acao);
    if (resposta.ok && acao.tipo === "confirmar") confete.current?.festejar();
    if (!resposta.ok && resposta.motivo === "sem-conexao") setAviso("Sem conexão. Tente de novo.");
    if (!resposta.ok && resposta.motivo === "ocupado") setAviso("Esse lugar acabou de ser ocupado.");
    if (!resposta.ok && resposta.motivo === "faltam-respostas") setAviso("Ainda falta alguém responder.");
    if (!resposta.ok && resposta.motivo === "sem-perguntas") setAviso("O quiz ainda não tem perguntas.");
    if (!resposta.ok && resposta.motivo === "faltam-autores") setAviso("Precisa de pelo menos duas pessoas com as resoluções entregues.");
    if (!resposta.ok && resposta.motivo === "faltam-jogadores") setAviso("O leilão precisa de pelo menos duas pessoas prontas.");
    if (!resposta.ok && resposta.motivo === "faltam-lances") setAviso("Ainda falta alguém dar lance.");
    if (!resposta.ok && resposta.motivo === "faltam-entender") setAviso("Ainda falta alguém tocar em “Ok, entendi”.");
    if (!resposta.ok && acao.tipo === "leilaoLance" && resposta.motivo === "leilao-fechado") setAviso("O tempo acabou antes de o lance chegar.");
    return resposta;
  }

  function conteudo() {
    if (tela === "sem-chave") return <SemChave />;
    if (tela === "carregando" || estado === null) return <Carregando />;
    const props: PropsDeTela = {
      estado,
      agir: agirDaqui,
      local: localAtual,
      mudarLocal: (parte) => setLocal({ ...localAtual, ...parte }),
    };
    if (tela === "quem") return <Quem {...props} />;
    if (tela === "amuleto") return <Amuleto {...props} />;
    if (tela === "cor") return <Cor {...props} />;
    if (tela === "quiz") return <Quiz {...props} />;
    if (tela === "resolucoes") return <Resolucoes {...props} />;
    if (tela === "leilao") return <Leilao {...props} />;
    if (tela === "sala") return <Sala {...props} aoConduzir={() => setConduzindo(true)} />;
    return <Hub {...props} aoConduzir={() => setConduzindo(true)} />;
  }

  const faixa = aviso ?? (situacao === "reconectando" ? "Reconectando…" : null);
  return (
    <>
      <Confete ref={confete} />
      {faixa !== null && (
        <div className="faixa" role="status">
          {faixa}
        </div>
      )}
      {conteudo()}
      {estado !== null && eu?.conduz === true && eu.pronta && (
        <MenuConduzir
          aberto={conduzindo}
          aoFechar={() => setConduzindo(false)}
          fase={estado.fase}
          chave={chave}
          pessoas={estado.pessoas}
          voce={estado.voce}
          agir={agirDaqui}
        />
      )}
    </>
  );
}

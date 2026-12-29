# Virada 2027, etapa 1 (base do hub): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As cinco telas do protótipo (quem é você, amuleto, cor, sala, hub) funcionando de verdade entre sete celulares, publicadas no Render, com as brincadeiras ainda "Em preparação".

**Architecture:** Um único serviço Node entrega as telas em React e mantém as conexões ao vivo por Socket.IO. As regras da festa vivem num módulo puro no servidor (`aplicar(estado, sessao, acao)`), que é a única fonte da verdade; a cada mudança o servidor grava o estado num arquivo e manda a cada celular a visão pública. O celular guarda só a chave da festa e um identificador do aparelho.

**Tech Stack:** Node ≥ 22, TypeScript, Express 5, Socket.IO 4, tsx, React 19, Vite, Vitest, `qrcode`, `@fontsource/fredoka`, `@fontsource/nunito`. Render (serviço web + disco persistente), GitHub (repositório privado).

**Spec:** `docs/superpowers/specs/2026-12-29-hub-da-virada-design.md`. Referência visual e de textos: `prototipo/index.html`.

## Global Constraints

- Idioma da interface: português do Brasil, só. Nomes de código (arquivos, funções, tipos) também em português, como no protótipo.
- Texto de corpo com no mínimo 18px; alvos de toque com no mínimo 56px.
- Um botão principal por tela, sempre visível no rodapé.
- Nenhum campo de digitação nesta etapa.
- Animações respeitam `prefers-reduced-motion`.
- Cores, letras, contornos, ícones dos amuletos, confete, contagem regressiva e redação de cada tela vêm de `prototipo/index.html`. Onde este plano não fixa um texto, vale o do protótipo.
- Amuletos (7, um por pessoa): romã, uva, ondas, pé direito, roupa branca, folha de louro, lentilha.
- Cores (9, podem repetir) e desejos, exatamente: amarelo "riqueza e abundância"; branco "paz"; verde "esperança e saúde"; rosa "amor"; vermelho "paixão e força"; azul "tranquilidade e harmonia"; laranja "coragem e energia"; roxo "espiritualidade e equilíbrio interior"; preto "poder e independência".
- Nomes e fotos dos participantes nunca entram no pacote das telas nem são servidos sem a chave da festa.
- Fontes Fredoka e Nunito embutidas no app; nenhuma requisição a `fonts.googleapis.com`.
- A interface não presume o gênero de ninguém: usar o nome da pessoa ou "quem conduz".
- Commits pequenos ao fim de cada tarefa; `git push` ao fim de cada tarefa (o Render publica a cada envio).

## Review Focus

1. **Arquivo de estado corrompido ou de uma lista antiga de participantes** (por exemplo, depois de trocar os nomes de exemplo pelos reais): o servidor liga com o que for válido e descarta o resto, sem cair. Teste na Tarefa 3.
2. **Mensagem malformada vinda de um celular** (sem dados, tipo errado, pessoa ou amuleto inexistente, sem função de resposta): o servidor responde `acao-invalida` e continua de pé. Teste na Tarefa 4.
3. **Duas abas do mesmo aparelho** (mesma sessão): as duas funcionam, e fechar uma não marca a pessoa como ausente. Teste na Tarefa 4.
4. **Quem conduz troca de aparelho no meio da festa:** o poder de conduzir acompanha a pessoa, não o aparelho; depois de assumir o lugar no novo celular, ainda abre e fecha o hub. Teste na Tarefa 2.
5. **Chave errada ou velha guardada no celular:** o app mostra a tela "peça o QR code" e esquece a chave ruim, em vez de ficar tentando reconectar para sempre. Teste na Tarefa 5.

## Mapa de arquivos

```
package.json  tsconfig.json  vite.config.ts  index.html  render.yaml  .gitignore
.claude/launch.json          prévia local (npm run dev, porta 5173)
compartilhado/
  catalogo.ts                AMULETOS e CORES (ids, nomes, desejos, hex): usado pelos dois lados
  tipos.ts                   Acao, Resposta, Motivo, EstadoPublico, PessoaPublica, Participante
servidor/
  participantes.ts           os sete participantes (nome, foto, quem conduz). Só no servidor.
  festa.ts                   regras puras: estadoInicial, aplicar, pessoaDaSessao, visaoPublica
  armazem.ts                 carregar e salvar o estado em arquivo
  ler-acao.ts                valida dados não confiáveis e devolve uma Acao ou null
  app.ts                     HTTP: /saude, /api/chave, /fotos protegidas, telas estáticas, noindex
  rede.ts                    Socket.IO: chave, sessões, presença, difusão do estado
  index.ts                   lê variáveis de ambiente e liga tudo
  *.test.ts                  testes ao lado de cada módulo
web/
  main.tsx  App.tsx  estilo.css
  memoria.ts                 chave da festa e sessão do aparelho no armazenamento do navegador
  conexao.ts                 cliente Socket.IO e o hook useFesta
  tela.ts                    decide qual tela mostrar a partir do estado
  pecas/                     Marca, Avatar, IconeAmuleto, Folha, Confete, Contagem
  telas/                     SemChave, Quem, Amuleto, Cor, Sala, Hub, MenuConduzir
fotos/                       fotos dos participantes (servidas só com a chave)
```

---

### Tarefa 1: Esqueleto publicado no Render

O menor app possível no ar, para provar em celulares de verdade o que é arriscado: conexão ao vivo pelo Render, reconexão depois de bloquear a tela, memória do navegador e disco persistente.

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `render.yaml`, `.claude/launch.json`, `servidor/index.ts`, `servidor/index.test.ts`, `web/main.tsx`, `web/App.tsx`, `fotos/.gitkeep`

**Interfaces:**
- Produces: scripts `npm run dev` (servidor em 3000 com `tsx watch`, Vite em 5173 com proxy de `/socket.io`, `/api`, `/fotos`, `/saude` para 3000), `npm run build` (`vite build` para `dist/`), `npm start` (`tsx servidor/index.ts`), `npm test` (`vitest run`).
- Produces: variáveis de ambiente `PORT` (padrão 3000), `CHAVE_DA_FESTA` (padrão `dev` fora de produção), `PASTA_DE_DADOS` (padrão `./dados`).
- Produces: `GET /saude` responde 200 com `ok`.

- [ ] **Step 1: Criar o projeto.** `package.json` com `"type": "module"`, `"engines": {"node": ">=22"}`, os scripts acima e as dependências da Tech Stack (`tsx` em `dependencies`, pois roda em produção). `.gitignore`: `node_modules`, `dist`, `dados`. `index.html` com `lang="pt-BR"`, `<meta name="robots" content="noindex">` e a meta de viewport do protótipo.

- [ ] **Step 2: Escrever o teste que falha** em `servidor/index.test.ts` (`pastaTemporaria()` cria uma pasta nova em `os.tmpdir()`; `proximo(socket, evento)` é a promessa do próximo evento):

```ts
test("saude responde ok e o socket conta os aparelhos conectados", async () => {
  const s = await ligar({ porta: 0, pastaDeDados: pastaTemporaria() });
  expect(await (await fetch(`${s.url}/saude`)).text()).toBe("ok");
  const a = io(s.url), b = io(s.url);
  await expect(proximo(b, "esqueleto")).resolves.toMatchObject({ conectados: 2, ligacoes: 1 });
  a.close(); b.close(); await s.fechar();
});
```

- [ ] **Step 3: Rodar e ver falhar.** `npm test` → FAIL, `ligar` não existe.

- [ ] **Step 4: Implementar `ligar(opcoes: { porta: number; pastaDeDados: string }): Promise<{ url: string; fechar(): Promise<void> }>` em `servidor/index.ts`.** Express serve `dist/` se existir; Socket.IO emite `esqueleto` `{ conectados, ligacoes }` a todos a cada conexão e desconexão. `ligacoes` é um contador gravado em `<pastaDeDados>/ligacoes.txt`, somado a cada vez que o servidor liga (é o que prova o disco). Quando o arquivo é executado direto, chama `ligar` com as variáveis de ambiente e escuta em `0.0.0.0`.

- [ ] **Step 5: Tela do esqueleto** em `web/App.tsx`: título "Virada 2027", a situação da conexão ("Conectado" ou "Reconectando…"), "N aparelhos conectados", "Servidor ligado N vezes" e os 6 primeiros caracteres de um identificador gerado com `crypto.randomUUID()` e guardado em `localStorage` (é o que prova a memória do navegador). Ao voltar a ficar visível (`visibilitychange`), reconecta se estiver desconectado.

- [ ] **Step 6: Rodar.** `npm test` → PASS. `npm run build && npm start`, abrir `http://localhost:3000` em duas abas → "2 aparelhos conectados".

- [ ] **Step 7: `render.yaml`.** Antes de gravar, conferir os campos contra as skills `render:render-blueprints` e `render:render-disks` e corrigir o que divergir:

```yaml
services:
  - type: web
    name: virada-2027
    runtime: node
    region: virginia
    plan: starter
    buildCommand: npm ci && npm run build
    startCommand: npm start
    healthCheckPath: /saude
    envVars:
      - key: NODE_ENV
        value: production
      - key: CHAVE_DA_FESTA
        generateValue: true
      - key: PASTA_DE_DADOS
        value: /var/dados
    disk:
      name: dados
      mountPath: /var/dados
      sizeGB: 1
```

- [ ] **Step 8: Repositório.** `git init -b main`, commit inicial (inclui `prototipo/` e `docs/`). **Depende de você:** criar um repositório privado vazio chamado `virada-2027` no GitHub e me passar o endereço. Depois `git remote add origin <endereço>` e `git push -u origin main`; se o envio pedir credenciais que eu não tenho, você roda o `git push` no terminal.

- [ ] **Step 9: Publicar.** **Depende de você:** autorizar o plugin do Render (`/mcp`) e aplicar o Blueprint no painel do Render, que mostra o custo do plano e do disco antes de confirmar. Se o plano contratado não permitir disco, remover o bloco `disk`, apontar `PASTA_DE_DADOS` para `/tmp/dados` e registrar no desenho que não publicamos durante a festa.

- [ ] **Step 10: Provar em celulares.** Abrir o endereço do Render num iPhone e num Android. Conferir: os dois mostram "2 aparelhos conectados"; bloquear um por um minuto e desbloquear → volta a "Conectado" sozinho; fechar e reabrir o navegador → o identificador é o mesmo; um novo envio ao GitHub → "Servidor ligado" sobe de 1 para 2 (o disco sobreviveu à publicação). Anotar no desenho o que falhar antes de seguir.

---

### Tarefa 2: Regras da festa

**Files:**
- Create: `compartilhado/catalogo.ts`, `compartilhado/tipos.ts`, `servidor/festa.ts`
- Test: `servidor/festa.test.ts`

**Interfaces:**
- Produces, em `compartilhado/catalogo.ts`:
  - `AMULETOS: readonly { id: AmuletoId; nome: string }[]`, ids `"roma" | "uva" | "ondas" | "pe-direito" | "roupa-branca" | "louro" | "lentilha"`, nomes como no protótipo.
  - `CORES: readonly { id: CorId; nome: string; desejo: string; hex: string; texto: string }[]`, ids `"amarelo" | "branco" | "verde" | "rosa" | "vermelho" | "azul" | "laranja" | "roxo" | "preto"`, desejos das Global Constraints, `hex` e `texto` copiados do `CORES` do protótipo.
- Produces, em `compartilhado/tipos.ts`:

```ts
export interface Participante { id: string; nome: string; foto: string | null; conduz: boolean }
export type Fase = "sala" | "hub";
export type Acao =
  | { tipo: "entrar"; pessoa: string; assumir?: boolean }
  | { tipo: "escolherAmuleto"; amuleto: AmuletoId }
  | { tipo: "escolherCor"; cor: CorId }
  | { tipo: "confirmar" } | { tipo: "desfazer" }
  | { tipo: "abrirHub" } | { tipo: "fecharHub" } | { tipo: "recomecar" };
export type Motivo = "acao-invalida" | "pessoa-desconhecida" | "ocupado" | "sem-lugar"
  | "amuleto-ocupado" | "avatar-incompleto" | "hub-aberto" | "so-quem-conduz";
export type Resposta = { ok: true } | { ok: false; motivo: Motivo };
export interface PessoaPublica {
  id: string; nome: string; foto: string | null; conduz: boolean;
  entrou: boolean; amuleto: AmuletoId | null; cor: CorId | null; pronta: boolean; ausente: boolean;
}
export interface EstadoPublico { fase: Fase; pessoas: PessoaPublica[]; voce: string | null }
```

- Produces, em `servidor/festa.ts`:

```ts
export interface Lugar { sessao: string; amuleto: AmuletoId | null; cor: CorId | null; pronta: boolean }
export interface EstadoFesta { fase: Fase; lugares: Record<string, Lugar> }   // chave: id da pessoa
export function estadoInicial(): EstadoFesta
export function aplicar(estado: EstadoFesta, sessao: string, acao: Acao, participantes: Participante[]):
  { ok: true; estado: EstadoFesta } | { ok: false; motivo: Motivo }
export function pessoaDaSessao(estado: EstadoFesta, sessao: string): string | null
export function visaoPublica(estado: EstadoFesta, sessao: string, conectadas: ReadonlySet<string>,
  participantes: Participante[]): EstadoPublico
```

`aplicar` nunca altera o estado recebido. "Travado" quer dizer: `fase === "hub"` e o lugar está `pronta`. Lugar travado não troca amuleto nem cor, não desfaz e não entra como outra pessoa (motivo `hub-aberto` nos quatro casos); lugar ainda não pronto pode tudo, mesmo com o hub aberto (é quem chegou depois). Assumir o lugar de alguém é sempre permitido, em qualquer fase.

- [ ] **Step 1: Escrever os testes que falham.** Participantes de teste: `ana` (conduz), `beto`, `caio`. Ajudantes: `seguir(passos, inicio = estadoInicial())` aplica uma lista de `[sessao, acao]` e lança se alguma falhar; `motivo(estado, sessao, acao)` devolve o motivo da falha ou `null`. Estados prontos: `comAnaPronta` (ana na sessão `s1`, com `roma`, `rosa` e `pronta`); `comAnaEBeto` (o anterior mais beto na sessão `s2`, sem amuleto); `comHubAberto` (`comAnaPronta` depois de `abrirHub`).

```ts
describe("lugares", () => {
  test("entrar em lugar livre", () => {
    const e = seguir([["s1", { tipo: "entrar", pessoa: "ana" }]]);
    expect(e.lugares.ana).toEqual({ sessao: "s1", amuleto: null, cor: null, pronta: false });
    expect(pessoaDaSessao(e, "s1")).toBe("ana");
  });
  test("pessoa desconhecida", () => expect(motivo(estadoInicial(), "s1", { tipo: "entrar", pessoa: "zeca" })).toBe("pessoa-desconhecida"));
  test("lugar ocupado sem assumir", () => expect(motivo(comAnaPronta, "s2", { tipo: "entrar", pessoa: "ana" })).toBe("ocupado"));
  test("com o hub aberto, quem está pronta não entra como outra pessoa", () =>
    expect(motivo(comHubAberto, "s1", { tipo: "entrar", pessoa: "beto" })).toBe("hub-aberto"));
  test("assumir mantém o avatar e tira o aparelho antigo", () => {
    const e = seguir([["s2", { tipo: "entrar", pessoa: "ana", assumir: true }]], comAnaPronta);
    expect(e.lugares.ana).toEqual({ ...comAnaPronta.lugares.ana, sessao: "s2" });
    expect(pessoaDaSessao(e, "s1")).toBeNull();
  });
  test("entrar de novo na mesma pessoa não muda nada", () =>
    expect(seguir([["s1", { tipo: "entrar", pessoa: "ana" }]], comAnaPronta)).toEqual(comAnaPronta));
  test("sessão que troca de pessoa libera o lugar e o amuleto antigos", () => {
    const e = seguir([["s1", { tipo: "entrar", pessoa: "beto" }]], comAnaPronta);
    expect(e.lugares.ana).toBeUndefined();
    expect(motivo(e, "s1", { tipo: "escolherAmuleto", amuleto: "roma" })).toBeNull();
  });
  test("desfazer antes de confirmar e depois, na sala, libera o lugar", () => { /* lugares.ana indefinido nos dois casos */ });
  test("desfazer com o hub aberto e avatar pronto", () => expect(motivo(comHubAberto, "s1", { tipo: "desfazer" })).toBe("hub-aberto"));
  test("ação de quem não tem lugar", () => expect(motivo(estadoInicial(), "s9", { tipo: "confirmar" })).toBe("sem-lugar"));
});

describe("avatar", () => {
  test("trocar de amuleto libera o anterior para outra pessoa", () => { /* ana: roma → uva; beto pega roma sem erro */ });
  test("amuleto de outra pessoa", () => expect(motivo(comAnaEBeto, "s2", { tipo: "escolherAmuleto", amuleto: "roma" })).toBe("amuleto-ocupado"));
  test("escolher de novo o próprio amuleto", () => expect(motivo(comAnaPronta, "s1", { tipo: "escolherAmuleto", amuleto: "roma" })).toBeNull());
  test("duas pessoas com a mesma cor", () => { /* ana e beto escolhem "rosa", sem erro */ });
  test("confirmar sem amuleto ou sem cor", () => { /* "avatar-incompleto" nos dois casos */ });
  test("confirmar com os dois deixa pronta; confirmar de novo não muda nada", () => {});
  test("pronta na sala pode trocar amuleto e cor", () => {});
  test("pronta com o hub aberto não troca", () => { /* "hub-aberto" para amuleto e para cor */ });
  test("quem chega com o hub aberto escolhe, confirma e fica pronta", () => {});
});

describe("conduzir", () => {
  test("só quem conduz abre, fecha e recomeça", () => { /* beto: "so-quem-conduz" nas três ações */ });
  test("abrir e fechar mudam a fase; repetir não muda nada", () => {});
  test("recomeçar devolve o estado inicial", () => expect(seguir([["s1", { tipo: "recomecar" }]], comHubAberto)).toEqual(estadoInicial()));
  test("quem conduz assume em outro aparelho e continua conduzindo", () => {
    const e = seguir([["s2", { tipo: "entrar", pessoa: "ana", assumir: true }], ["s2", { tipo: "fecharHub" }]], comHubAberto);
    expect(e.fase).toBe("sala");
    expect(motivo(e, "s1", { tipo: "abrirHub" })).toBe("sem-lugar");
  });
});

describe("visão pública", () => {
  test("lista todos na ordem da configuração, com voce e ausente certos, sem vazar a sessão", () => {
    const v = visaoPublica(comAnaPronta, "s1", new Set(), P);
    expect(v.voce).toBe("ana");
    expect(v.pessoas.map((p) => p.id)).toEqual(["ana", "beto", "caio"]);
    expect(v.pessoas[0]).toMatchObject({ entrou: true, amuleto: "roma", cor: "rosa", pronta: true, ausente: true, conduz: true });
    expect(v.pessoas[1]).toMatchObject({ entrou: false, ausente: false });
    expect(JSON.stringify(v)).not.toContain("s1");
    expect(visaoPublica(comAnaPronta, "s1", new Set(["s1"]), P).pessoas[0].ausente).toBe(false);
  });
});
```

Os testes com corpo em comentário seguem o mesmo molde dos vizinhos; o comentário diz o que afirmar.

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run servidor/festa.test.ts` → FAIL, módulo inexistente.
- [ ] **Step 3: Implementar `compartilhado/catalogo.ts`, `compartilhado/tipos.ts` e `servidor/festa.ts`** com as assinaturas acima.
- [ ] **Step 4: Rodar.** `npx vitest run servidor/festa.test.ts` → PASS.
- [ ] **Step 5: Commit e push.** `git commit -m "regras da festa: lugares, avatar e conduzir"`.

---

### Tarefa 3: Estado gravado em arquivo

**Files:**
- Create: `servidor/armazem.ts`
- Test: `servidor/armazem.test.ts`

**Interfaces:**
- Consumes: `EstadoFesta`, `estadoInicial` (Tarefa 2); `Participante`, `AMULETOS`, `CORES`.
- Produces:

```ts
export function carregar(arquivo: string, participantes: Participante[]): EstadoFesta
export function salvar(arquivo: string, estado: EstadoFesta): void
```

`carregar` nunca lança. `salvar` cria a pasta se faltar e grava de forma atômica (arquivo temporário e depois `rename`).

- [ ] **Step 1: Escrever os testes que falham** (cada um numa pasta temporária):

```ts
test("arquivo que não existe devolve o estado inicial", () => expect(carregar(arq, P)).toEqual(estadoInicial()));
test("salvar e carregar devolve o mesmo estado", () => { salvar(arq, comHubAberto); expect(carregar(arq, P)).toEqual(comHubAberto); });
test("salvar cria a pasta que falta", () => { salvar(join(pasta, "a/b/festa.json"), estadoInicial()); });
test("lixo no arquivo devolve o estado inicial", () => { writeFileSync(arq, "{{{"); expect(carregar(arq, P)).toEqual(estadoInicial()); });
test("descarta o que não vale e mantém o resto", () => {
  writeFileSync(arq, JSON.stringify({ fase: "festa", lugares: {
    ana:  { sessao: "s1", amuleto: "roma", cor: "rosa", pronta: true },
    zeca: { sessao: "s2", amuleto: "uva", cor: "azul", pronta: true },      // pessoa fora da lista
    beto: { sessao: "s3", amuleto: "abacaxi", cor: "rosa", pronta: true },   // amuleto inexistente
    caio: "oi",                                                              // forma errada
  } }));
  expect(carregar(arq, P)).toEqual({ fase: "sala", lugares: { ana: { sessao: "s1", amuleto: "roma", cor: "rosa", pronta: true } } });
});
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run servidor/armazem.test.ts` → FAIL.
- [ ] **Step 3: Implementar `carregar` e `salvar`.**
- [ ] **Step 4: Rodar.** → PASS.
- [ ] **Step 5: Commit e push.** `git commit -m "estado da festa gravado em arquivo"`.

---

### Tarefa 4: Servidor ao vivo, com chave da festa

Substitui o esqueleto da Tarefa 1 pelo servidor de verdade.

**Files:**
- Create: `servidor/participantes.ts`, `servidor/ler-acao.ts`, `servidor/app.ts`, `servidor/rede.ts`
- Modify: `servidor/index.ts` (passa a montar `criarApp` + `ligarRede`; some o evento `esqueleto`)
- Test: `servidor/rede.test.ts`, `servidor/app.test.ts`; apagar `servidor/index.test.ts`

**Interfaces:**
- Consumes: `aplicar`, `visaoPublica`, `carregar`, `salvar`.
- Produces:

```ts
// servidor/participantes.ts — por enquanto os sete nomes de exemplo do protótipo, foto null, "marina" conduz
export const PARTICIPANTES: Participante[]
// servidor/ler-acao.ts
export function lerAcao(dados: unknown): Acao | null     // null para qualquer coisa que não seja uma Acao bem formada
// servidor/app.ts
export function criarApp(o: { chave: string; pastaFotos: string; pastaWeb: string | null }): express.Express
// servidor/rede.ts
export function ligarRede(http: import("node:http").Server,
  o: { chave: string; participantes: Participante[]; arquivo: string }): { fechar(): Promise<void> }
```

- Protocolo Socket.IO:
  - Aperto de mão: `auth: { chave: string; sessao: string }`. Chave diferente → erro de conexão com mensagem `"chave"`. `sessao` que não seja texto de 8 a 64 caracteres → mensagem `"sessao"`.
  - Servidor → celular: evento `estado` com um `EstadoPublico` (o `visaoPublica` daquela sessão), ao conectar e a cada mudança de estado ou de presença, para todos.
  - Celular → servidor: evento `acao` com os dados e uma função de resposta que recebe uma `Resposta`. O servidor passa os dados por `lerAcao`; `null` → `{ ok: false, motivo: "acao-invalida" }`. Se `aplicar` der certo, grava com `salvar` e difunde.
  - Presença: uma sessão está conectada enquanto tiver ao menos um socket aberto.
- HTTP:
  - `GET /saude` → 200 `ok`.
  - `POST /api/chave` com JSON `{ chave }` → 204 e um cookie `festa` (httpOnly, SameSite=Lax, Secure em produção, 7 dias) quando confere; 401 quando não.
  - `GET /fotos/:arquivo` → o arquivo de `pastaFotos` só com o cookie válido; 401 sem ele; 404 para nome com barra, `..` ou inexistente.
  - `GET /robots.txt` → `User-agent: *` / `Disallow: /`. Toda resposta leva `X-Robots-Tag: noindex`.
  - O resto: arquivos de `pastaWeb`, com `index.html` para qualquer outro caminho.

- [ ] **Step 1: Escrever os testes que falham.** Ajudantes: `subir(arquivo?)` liga `criarApp` + `ligarRede` na porta 0 com chave `"segredo"` e os participantes de teste (`ana` conduz, `beto`, `caio`); `celular(sessao, chave = "segredo")` devolve um cliente com `agir(acao)` (promessa da `Resposta`), `agirCru(dados)` (o mesmo, sem checagem de tipo) e `estado(predicado)` (promessa do próximo evento `estado` que satisfaça o predicado, com limite de 1s). Nos testes, `a` é a sessão `s-ana` e `b` a sessão `s-beto`.

```ts
// rede.test.ts
test("chave errada é recusada com a mensagem 'chave'", async () => {});
test("ao conectar recebe o estado com três pessoas e voce nulo", async () => {});
test("uma pessoa entra e a outra vê em menos de um segundo", async () => {
  await a.agir({ tipo: "entrar", pessoa: "ana" });
  expect((await b.estado((e) => e.pessoas[0].entrou)).voce).toBeNull();
});
test("corrida pelo mesmo amuleto: uma resposta ok, a outra amuleto-ocupado", async () => {
  // antes: a entrou como ana e b como beto
  const pegarRoma = { tipo: "escolherAmuleto", amuleto: "roma" } as const;
  const [r1, r2] = await Promise.all([a.agir(pegarRoma), b.agir(pegarRoma)]);
  expect([r1.ok, r2.ok].sort()).toEqual([false, true]);
});
test.each([null, 42, {}, { tipo: "voar" }, { tipo: "entrar" }, { tipo: "entrar", pessoa: 5 },
  { tipo: "escolherAmuleto", amuleto: "abacaxi" }, { tipo: "escolherCor", cor: "bege" }])(
  "ação malformada %j responde acao-invalida e o servidor segue de pé", async (dados) => {
    expect(await a.agirCru(dados)).toEqual({ ok: false, motivo: "acao-invalida" });
    expect((await a.agir({ tipo: "entrar", pessoa: "ana" })).ok).toBe(true);
  });
test("ação enviada sem função de resposta não derruba o servidor", async () => {});
test("desconectar marca ausente; reconectar com a mesma sessão desmarca", async () => {});
test("duas conexões da mesma sessão: fechar uma não marca ausente", async () => {});
test("reiniciar o servidor com o mesmo arquivo mantém todo mundo onde estava", async () => {
  // ana pronta com hub aberto; fechar tudo; subir de novo com o mesmo arquivo; reconectar "s-ana"
  expect(await a2.estado(() => true)).toMatchObject({ fase: "hub", voce: "ana" });
});
test("recomeçar devolve todos à primeira tela", async () => { /* a e b recebem voce nulo e ninguém entrou */ });

// app.test.ts
test("saude", async () => {});
test("foto sem cookie → 401; com chave errada em /api/chave → 401; com a certa → 204 e a foto passa a 200", async () => {});
test("nome de foto com '..' ou barra → 404 e nunca entrega arquivo de fora da pasta", async () => {
  for (const nome of ["..%2Fpackage.json", "%2e%2e%2fpackage.json", "a%2Fb.jpg"]) expect((await pegar(`/fotos/${nome}`, cookie)).status).toBe(404);
});
test("toda resposta leva X-Robots-Tag: noindex e /robots.txt proíbe tudo", async () => {});
```

- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `participantes.ts`, `ler-acao.ts`, `app.ts`, `rede.ts` e refazer `index.ts`: fora de produção a chave padrão é `dev`; em produção, sem `CHAVE_DA_FESTA`, o processo termina com erro claro. O arquivo de estado é `<PASTA_DE_DADOS>/festa.json`.
- [ ] **Step 4: Rodar.** `npm test` → PASS.
- [ ] **Step 5: Commit e push.** `git commit -m "servidor ao vivo com chave da festa e fotos protegidas"`. (A tela do esqueleto deixa de receber dados até a Tarefa 5; tudo bem.)

---

### Tarefa 5: Conexão no celular e escolha da tela

**Files:**
- Create: `web/memoria.ts`, `web/conexao.ts`, `web/tela.ts`, `web/telas/SemChave.tsx`
- Modify: `web/App.tsx` (mostra a tela certa; por enquanto, um título simples no lugar das telas que ainda não existem)
- Test: `web/memoria.test.ts`, `web/tela.test.ts`

**Interfaces:**
- Consumes: protocolo e tipos da Tarefa 4.
- Produces:

```ts
// web/memoria.ts — recebe os armazenamentos por parâmetro para ser testável
export interface Guardas { local: Storage; aba: Storage }
export function lerChave(endereco: { hash: string }, g: Guardas): string | null
export function esquecerChave(g: Guardas): void
export function sessaoDoAparelho(g: Guardas): string
// web/conexao.ts
export type Situacao = "sem-chave" | "conectando" | "ligada" | "reconectando";
export function useFesta(): { situacao: Situacao; estado: EstadoPublico | null; agir(acao: Acao): Promise<Resposta> }
// web/tela.ts
export type Tela = "sem-chave" | "carregando" | "quem" | "amuleto" | "cor" | "sala" | "hub";
export interface Local { passo: "amuleto" | "cor"; editando: boolean }
export function telaAtual(situacao: Situacao, estado: EstadoPublico | null, local: Local): Tela
```

- Comportamento de `memoria`: o link do QR code é `https://…/#k=<chave>`. `lerChave` pega `k` do `hash`, guarda em `local["virada.chave"]` e devolve; sem `k` no `hash`, devolve o guardado. `sessaoDoAparelho` devolve o identificador em `local["virada.sessao"]`, criando com `crypto.randomUUID()` se faltar. Para simular vários aparelhos em abas do mesmo navegador, um `s=<nome>` no `hash` é guardado em `aba["virada.aparelho"]` e vira sufixo das duas chaves de armazenamento (`virada.sessao.<nome>`).
- Comportamento de `useFesta`: sem chave → `"sem-chave"`, sem conectar. Antes de conectar, faz `POST /api/chave` (para o cookie das fotos). Erro de conexão com mensagem `"chave"`, ou 401 em `/api/chave` → `esquecerChave`, fecha o socket e fica em `"sem-chave"`. Depois de ler o `hash`, limpa-o do endereço com `history.replaceState`. Ao voltar a ficar visível, reconecta se estiver desconectado.
- `telaAtual`: `"sem-chave"` → `sem-chave`; sem estado ainda → `carregando`; `voce` nulo → `quem`; você ainda não `pronta` → `local.passo`; `pronta` e `local.editando` e fase `sala` → `local.passo`; `pronta` e fase `sala` → `sala`; `pronta` e fase `hub` → `hub` (mesmo com `editando`).
- `SemChave`: o logo e o texto "Peça o QR code para quem está organizando a festa." Nada de nomes ou fotos.

- [ ] **Step 1: Escrever os testes que falham.**

```ts
// memoria.test.ts (com um Storage falso em memória)
test("chave vem do link e fica guardada", () => { expect(lerChave({ hash: "#k=abc" }, g)).toBe("abc"); expect(lerChave({ hash: "" }, g)).toBe("abc"); });
test("sem link e sem nada guardado", () => expect(lerChave({ hash: "" }, g)).toBeNull());
test("esquecer apaga a chave", () => { lerChave({ hash: "#k=abc" }, g); esquecerChave(g); expect(lerChave({ hash: "" }, g)).toBeNull(); });
test("a sessão é criada uma vez e se repete", () => expect(sessaoDoAparelho(g)).toBe(sessaoDoAparelho(g)));
test("s= no link separa aparelhos simulados e sobrevive ao recarregar a aba", () => {
  lerChave({ hash: "#k=abc&s=2" }, g); const s2 = sessaoDoAparelho(g);
  expect(s2).not.toBe(sessaoDoAparelho({ local: g.local, aba: novoStorage() }));
  lerChave({ hash: "" }, g); expect(sessaoDoAparelho(g)).toBe(s2);
});

// tela.test.ts — uma linha por regra de telaAtual acima, por exemplo:
test("sem chave", () => expect(telaAtual("sem-chave", null, L)).toBe("sem-chave"));
test("pronta com hub aberto vai para o hub mesmo se estava editando", () =>
  expect(telaAtual("ligada", prontaNoHub, { passo: "cor", editando: true })).toBe("hub"));
```

- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `memoria.ts`, `tela.ts`, `conexao.ts`, `SemChave.tsx` e ligar em `App.tsx`.
- [ ] **Step 4: Rodar.** `npm test` → PASS.
- [ ] **Step 5: Conferir à mão a chave errada** (Review Focus 5). `npm run dev`; abrir `http://localhost:5173/#k=errada` → tela "Peça o QR code…", sem tentativas repetidas no painel de rede; recarregar sem `hash` → continua nessa tela. Abrir `/#k=dev` → sai dela.
- [ ] **Step 6: Commit e push.** `git commit -m "conexão do celular e escolha da tela"`.

---

### Tarefa 6: Visual e as três telas de entrada

**Files:**
- Create: `web/estilo.css`, `web/pecas/Marca.tsx`, `web/pecas/IconeAmuleto.tsx`, `web/pecas/Avatar.tsx`, `web/pecas/Folha.tsx`, `web/pecas/Confete.tsx`, `web/telas/Quem.tsx`, `web/telas/Amuleto.tsx`, `web/telas/Cor.tsx`
- Modify: `web/main.tsx` (importa as fontes e o estilo), `web/App.tsx`

**Interfaces:**
- Consumes: `useFesta`, `telaAtual`, `Local`, `AMULETOS`, `CORES`.
- Produces: `<Marca tamanho="grande" | "pequena" />`, `<IconeAmuleto id={AmuletoId} />`, `<Avatar amuleto cor tamanho="normal" | "grande" />`, `<Folha aberta aoFechar>{filhos}</Folha>`, `<Confete />` com `festejar()` exposto por ref. Cada tela recebe `{ estado, agir, local, mudarLocal }`.

- [ ] **Step 1: Portar o visual.** `estilo.css` com as variáveis e classes do `<style>` do protótipo, sem mudar valores. `main.tsx` importa `@fontsource/fredoka` (500, 600, 700) e `@fontsource/nunito` (600, 700, 800). Os SVGs de `AMULETOS` no protótipo viram `IconeAmuleto`; o confete e a folha de detalhe viram `Confete` e `Folha`.
- [ ] **Step 2: Tela Quem.** As fotos na ordem de `estado.pessoas`; foto `null` mostra a inicial. Quem já entrou aparece com a etiqueta "já entrou". Tocar numa pessoa livre seleciona, e o botão do rodapé vira "Sou {nome}!" e envia `entrar`. Tocar em quem já entrou abre uma `Folha`: "{nome} já entrou em outro aparelho. É você?", botões "Sou eu" (envia `entrar` com `assumir: true`) e "Não".
- [ ] **Step 3: Tela Amuleto.** Prévia grande do avatar. Tocar num amuleto livre envia `escolherAmuleto` na hora. Amuleto de outra pessoa aparece apagado, com "É de {nome}", e não responde ao toque. Resposta `amuleto-ocupado` não mostra erro: o estado novo já o apaga. "Continuar" (habilitado com amuleto) passa a `passo: "cor"`. "Voltar": se você não está `pronta`, envia `desfazer`; se está editando, sai da edição. Em edição aparece o link "Não sou {nome}", que abre uma `Folha` de confirmação e envia `desfazer`.
- [ ] **Step 4: Tela Cor.** As nove cores; tocar envia `escolherCor` e mostra "{Cor} para atrair {desejo}". A cor escolhida define `--minha` e `--minha-texto` no documento, a partir de `estado` (para sobreviver ao recarregar). Botão do rodapé: "Entrar na festa" (envia `confirmar` e dispara o confete) ou, em edição, "Pronto" (sai da edição). "Voltar" passa a `passo: "amuleto"`.
- [ ] **Step 5: Conferir no navegador, em 375×812.** `npm run dev`. Abrir `/#k=dev&s=1` e `/#k=dev&s=2` em duas abas. Conferir contra o protótipo aberto ao lado: as três telas são visualmente as mesmas; escolher a romã na aba 1 apaga na aba 2 com "É de {nome}" em menos de um segundo; recarregar a aba 1 no meio da escolha volta para a mesma tela com as mesmas escolhas; nenhuma requisição a `fonts.googleapis.com` no painel de rede; `npm test` continua PASS.
- [ ] **Step 6: Commit e push.** `git commit -m "visual do protótipo e telas de entrada"`.

---

### Tarefa 7: Sala, hub e o menu de quem conduz

**Files:**
- Create: `web/pecas/Contagem.tsx`, `web/telas/Sala.tsx`, `web/telas/Hub.tsx`, `web/telas/MenuConduzir.tsx`
- Modify: `web/App.tsx`

**Interfaces:**
- Consumes: peças da Tarefa 6; `qrcode` (`QRCode.toDataURL`); `lerChave` para montar o link.
- Produces: nada que tarefas futuras desta etapa consumam.

- [ ] **Step 1: Sala.** Lista só quem está `pronta`, com `Avatar`, nome e "quer {desejo}". Quem está `ausente` aparece esmaecido, com a etiqueta "ausente". A sua linha tem a etiqueta "Você" e, ao toque, entra em edição (`editando: true`, `passo: "amuleto"`). Subtítulo: "{n} de 7 na sala." Sem botão "Sair". Rodapé: quem conduz vê o botão "Abrir as brincadeiras" (envia `abrirHub`); os outros veem o texto "Esperando {nome de quem conduz} abrir as brincadeiras".
- [ ] **Step 2: Hub.** Contagem regressiva para `2027-01-01T00:00` no horário do aparelho e os quatro cartões de `JOGOS` do protótipo, cada um abrindo a `Folha` "Em preparação". O botão com as bolinhas ("7 na sala") abre uma `Folha` com a lista da sala, só para ver.
- [ ] **Step 3: Menu de quem conduz.** Só para quem tem `conduz`, um botão "Conduzir" no topo da Sala e do Hub abre uma `Folha` com: "Mostrar QR code" (QR de `<origem>/#k=<chave>`, grande, com o texto "Aponte a câmera para entrar"); "Voltar todos para a sala" (só no hub; envia `fecharHub`); "Recomeçar a festa", que pede uma segunda confirmação ("Isso apaga tudo e devolve todos à primeira tela.") antes de enviar `recomecar`.
- [ ] **Step 4: Conferir no navegador com sete abas** (`s=1` a `s=7`, 375×812), percorrendo os itens de "Pronto quando" do desenho que não dependem do Render: sete pessoas se veem na sala; quem não conduz não vê "Abrir as brincadeiras"; abrir o hub leva todas as abas prontas ao hub e uma aba que ainda está escolhendo cai no hub ao confirmar; "Voltar todos para a sala" traz todas; editar o avatar na sala reflete nas outras; fechar uma aba marca "ausente" nas outras e reabrir desmarca; parar e religar `npm run dev` mantém todas onde estavam; "Recomeçar a festa" devolve todas à primeira tela. `npm test` → PASS.
- [ ] **Step 5: Commit e push.** `git commit -m "sala, hub e menu de quem conduz"`.

---

### Tarefa 8: Prova final em celulares

**Files:**
- Modify: `docs/superpowers/specs/2026-12-29-hub-da-virada-design.md` (só se algo observado contrariar o desenho)

- [ ] **Step 1: Conferir a publicação.** O painel do Render mostra a última publicação como concluída; `GET <endereço>/saude` → `ok`. Ler o valor de `CHAVE_DA_FESTA` no painel e montar o link `<endereço>/#k=<chave>`.
- [ ] **Step 2: Sem a chave.** Abrir `<endereço>` numa janela anônima → tela "Peça o QR code…"; `<endereço>/fotos/qualquer.jpg` → 401.
- [ ] **Step 3: Com celulares.** **Depende de você:** abrir o link num iPhone e num Android (eu abro as outras cinco pessoas em abas). Percorrer a lista inteira de "Pronto quando" do desenho, incluindo: amuleto apaga no outro celular em menos de um segundo; bloquear um celular por um minuto e desbloquear o devolve à mesma tela; reiniciar o serviço no painel do Render mantém todos onde estavam; o QR code do menu "Conduzir" abre o app no outro celular.
- [ ] **Step 4: Recomeçar a festa** pelo menu, para deixar o servidor limpo.
- [ ] **Step 5: Registrar** no desenho qualquer item que não passou e o que foi decidido sobre ele; commit e push.

---

### Tarefa 9: Nomes e fotos de verdade

Só começa quando os sete nomes, as fotos e quem conduz chegarem. Pode ser feita a qualquer momento depois da Tarefa 4.

**Files:**
- Modify: `servidor/participantes.ts`
- Create: `fotos/<id>.jpg` (sete arquivos)

- [ ] **Step 1: Preparar as fotos.** Cada foto recortada em quadrado centrado no rosto e reduzida a 400×400 JPEG (`sips` já vem no macOS), salva como `fotos/<id>.jpg`, com `id` em minúsculas e sem acento.
- [ ] **Step 2: Atualizar `PARTICIPANTES`** com os sete `id`, `nome` como deve aparecer na tela, `foto: "<id>.jpg"` e `conduz: true` em uma pessoa só.
- [ ] **Step 3: Conferir.** `npm test` → PASS (os testes usam participantes próprios). `npm run dev`: as sete fotos aparecem na tela Quem; sem a chave, `/fotos/<id>.jpg` → 401.
- [ ] **Step 4: Commit e push**, depois "Recomeçar a festa" no app publicado, porque os lugares gravados com os ids de exemplo deixam de valer.

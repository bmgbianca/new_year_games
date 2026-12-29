# Virada 2027: desenho da etapa 1 (a base do hub)

Data: 29/12/2026. Festa: noite de 31/12/2026.

## O que é e por quê

Um web app para celular que reúne as brincadeiras da festa de Réveillon de uma família de sete pessoas. Todos estão na mesma sala, cada um no próprio celular.

Esta etapa entrega só a base: entrar na festa, montar o avatar, ver quem chegou e abrir o hub de brincadeiras. As brincadeiras em si (bingo, retrospectiva, resoluções, linha do tempo do cinema) vêm depois, uma de cada vez, em cima desta base.

O motivo de começar por aqui: é a parte que todas as brincadeiras compartilham, e é a que só se prova com celulares de verdade conversando entre si. Quanto antes estiver publicada, mais tempo sobra para testar antes do dia 31.

## Quem usa

Sete pessoas, de 31 a 65 anos. Uma delas conduz a festa: joga junto com os outros e também abre o hub e, mais tarde, inicia cada brincadeira. É quem pediu este app.

## Objetivos

- Qualquer um dos sete entra sem ajuda, sem digitar nada, sem cadastro nem senha.
- Os sete celulares veem o mesmo estado ao vivo: quem chegou, quem pegou qual amuleto, quando o hub abre.
- Recarregar a página ou bloquear a tela não tira ninguém da festa.
- O app está publicado num endereço que vira QR code, pronto para teste em celulares reais.

## Fora desta etapa

- As brincadeiras. No hub, os quatro cartões aparecem como "Em preparação".
- Reconhecimento de rosto por selfie (descartado; a entrada é "toque na sua foto").
- Mais de uma festa ou sala, placar, contas de usuário, funcionamento sem internet.

## O que seria um fracasso mesmo "funcionando"

- Alguém de 65 anos precisar de ajuda para entrar.
- Um soluço do servidor no meio da festa mandar todo mundo de volta para a primeira tela.
- A festa depender de o celular de quem conduz estar com a tela ligada (além de apertar os botões de conduzir).
- As fotos dos rostos ficarem acessíveis a quem não é da festa.

## Restrições

- Prazo: precisa estar testado em celulares reais antes da noite do dia 31.
- Celulares variados (iPhone e Android), navegador do próprio aparelho, sem instalar nada.
- Português do Brasil, só.
- Hospedagem no Render, num plano pago que não "dorme" (quem pediu o app acredita já ter esse plano; confirmar na publicação).

## Caminhos considerados

1. **Servidor próprio pequeno, com conexão ao vivo (escolhido).** Um programa guarda o estado da festa e avisa todos os celulares a cada mudança. As regras ficam num lugar só, ninguém vê o que não deve, e nenhum sorteio passa pelo celular de um jogador. Custo: precisa ficar no ar durante a festa, resolvido pelo plano pago do Render.
2. **Banco de dados em tempo real pronto (Firebase ou Supabase).** Sem servidor para manter, mas as regras rodariam nos celulares e um deles viraria o "juiz". Se a tela desse aparelho bloqueasse, a brincadeira travaria. Exigiria ainda conta e projeto num serviço novo.
3. **Só as telas em React, sem tempo real por enquanto.** Mais rápido hoje, mas adia justamente a parte arriscada, com dois dias de prazo.

Quem pediu o app escolheu o caminho 1.

## Decisões de quem pediu o app (como foram tomadas)

- Cada pessoa joga no próprio celular; todos na mesma festa.
- Visual lúdico e colorido, não "sério". As cores representam desejos de Ano Novo.
- Entrada tocando na própria foto, com o nome embaixo. Ninguém digita o nome.
- Avatar = amuleto sobre a cor escolhida.
  - Amuletos (sete, um por pessoa, não repetem): romã, uva, ondas, pé direito, roupa branca, folha de louro, lentilha. Escolhidos "por diversão".
  - Cores (nove, podem repetir), cada uma com seu desejo:
    - amarelo: riqueza e abundância
    - branco: paz
    - verde: esperança e saúde
    - rosa: amor
    - vermelho: paixão e força
    - azul: tranquilidade e harmonia
    - laranja: coragem e energia
    - roxo: espiritualidade e equilíbrio interior
    - preto: poder e independência
- Quem conduz joga junto. Nenhum sorteio depende dessa pessoa: tudo que é sorteado é feito pelo app.
- React nas telas; servidor próprio; Render.
- Há uma conta no GitHub já ligada ao Render.
- As fotos de rosto e os nomes ficam no repositório privado de código, ciente de que permanecem no histórico dele.

## Como o app se comporta

O protótipo em `prototipo/index.html` é a referência visual e de textos desta etapa: cores, letras, contornos, confete, ícones dos amuletos, contagem regressiva e a redação de cada tela. A etapa 1 reproduz aquelas cinco telas, agora de verdade.

### As telas

1. **Quem é você?** As sete fotos com os nomes. A pessoa toca na sua e confirma no botão ("Sou Marina!").
2. **Escolha seu amuleto.** Prévia grande do avatar no topo. Amuletos que já têm dono aparecem apagados, com "É de Roberto".
3. **Escolha sua cor.** As nove cores; ao tocar, aparece o desejo ("Rosa para atrair amor"). A cor escolhida passa a ser a cor dos botões daquela pessoa.
4. **Sala.** Lista de quem já entrou, com avatar, nome e desejo ("quer paixão e força"). Atualiza sozinha.
5. **Hub.** Contagem regressiva para a meia-noite e os quatro cartões de brincadeiras, "Em preparação".

### As regras

Uma festa só. Não existe código de sala: o endereço do app é a festa. As sete pessoas são fixas e vêm de uma lista de configuração (nome, foto, quem conduz).

**Entrar**
- Tocar numa foto e confirmar faz aquela pessoa "entrar" naquele celular.
- Foto de quem já entrou continua visível, marcada como "já entrou". Tocar nela pergunta "Marina já entrou em outro aparelho. É você?" e, com o sim, este celular assume o lugar e o outro volta para a primeira tela. É uma festa de família: confiança no lugar de senha. *(decisão minha)*
- O celular lembra quem a pessoa é. Ao reabrir ou recarregar, ela volta direto para onde estava.

**Desfazer e sair** *(decisão minha)*
- Antes de confirmar a cor, o "Voltar" da tela do amuleto desfaz a entrada: libera a foto e o amuleto reservado. Serve para quem tocou na foto errada.
- Na sala não existe botão "Sair" (o do protótipo sai). Um toque acidental não pode derrubar o avatar de ninguém.
- Quem já está na sala e percebe que entrou como a pessoa errada resolve na tela de editar o avatar, num link discreto "Não sou Marina", com confirmação. Isso libera a foto e o amuleto.
- Com o hub aberto ninguém sai nem troca de avatar. Se for preciso, quem conduz traz todos de volta para a sala.

**Amuleto**
- O amuleto fica reservado no instante do toque, e apaga na hora nos outros celulares. Trocar de amuleto libera o anterior. *(decisão minha)*
- Se duas pessoas tocarem no mesmo quase juntas, vale quem chegou primeiro ao servidor; a outra vê o amuleto apagar e escolhe outro.
- Sete amuletos para sete pessoas: sempre sobra um para cada.

**Cor**
- Livre, pode repetir.

**Sala e hub**
- A pessoa aparece na sala para os outros depois de confirmar a cor ("Entrar na festa").
- Na sala, cada um pode tocar no próprio avatar para trocar amuleto ou cor enquanto o hub não abriu. *(decisão minha)*
- Só quem conduz vê o botão "Abrir as brincadeiras". Os outros veem "Esperando Marina abrir as brincadeiras", com o nome de quem conduz. O hub pode ser aberto a qualquer momento, mesmo sem os sete.
- Quando o hub abre, todos que estão na sala passam para o hub ao mesmo tempo. Quem entrar depois cai direto no hub ao terminar o avatar.
- No hub, quem conduz tem como voltar todo mundo para a sala.

**Quedas e recuperação**
- Se um celular perde a conexão ou bloqueia a tela, a pessoa continua na festa com seu amuleto e sua cor; aparece como "ausente" na sala até voltar. Ao voltar, reconecta sozinha.
- O servidor é a única fonte da verdade. A cada mudança ele grava o estado inteiro da festa num arquivo, e ao ligar lê esse arquivo. Se reiniciar, todos continuam onde estavam, inclusive quem está com o celular no bolso, e o hub continua aberto ou fechado como estava. *(decisão minha; substitui a ideia anterior de os celulares reapresentarem suas escolhas, que fazia sumir quem estivesse com a tela bloqueada)*
- O celular guarda só quem a pessoa é e a chave da festa. Se o servidor não a reconhece mais como dentro da festa, ela volta para a primeira tela.
- **Recomeçar a festa:** quem conduz tem uma ação, com confirmação, que apaga tudo e devolve todos à primeira tela. É o que limpa os testes dos dias anteriores antes da festa de verdade. *(decisão minha)*

**Fotos e privacidade** *(decisão minha)*
- O QR code leva a um link que contém uma chave da festa. Sem a chave, o app não mostra nomes nem fotos, só um aviso de "peça o QR code para quem está organizando a festa".
- O celular guarda a chave depois da primeira visita.
- O site pede aos buscadores que não o indexem.

### Regras de uso para todas as telas

- Texto de corpo com no mínimo 18px; alvos de toque com no mínimo 56px.
- Um botão principal por tela, sempre visível no rodapé.
- Nenhum campo de digitação nesta etapa.
- Animações respeitam a preferência de "reduzir movimento" do aparelho.

## Como é feito *(decisões minhas, salvo o que está em "Decisões de quem pediu o app")*

- **Telas:** React com TypeScript, montado com Vite. CSS simples com as variáveis de cor do protótipo. Fontes Fredoka e Nunito embutidas no app (o protótipo dependia da internet para carregá-las).
- **Servidor:** Node com TypeScript, conexão ao vivo por WebSocket usando Socket.IO, escolhido por já tratar de reconexão quando a tela bloqueia.
- **Estado da festa:** um módulo puro no servidor (entra uma ação, sai o novo estado), separado da parte de rede, para ser testado sem navegador. A cada mudança, o servidor manda o estado público inteiro para todos; ele é pequeno.
- **Gravação do estado:** um arquivo num disco persistente do Render, para sobreviver a reinícios e a novas publicações. Confirmar na primeira publicação que o plano contratado permite o disco; se não permitir, o arquivo fica no disco comum do serviço (sobrevive a reinícios do programa, não a novas publicações) e evitamos publicar durante a festa.
- **Um serviço só:** o mesmo servidor entrega as telas e mantém as conexões. Um único endereço, uma única publicação no Render.
- **Testes:** as regras do estado da festa escritas com teste primeiro (entrar, assumir lugar, desfazer a entrada, "não sou eu", reservar e liberar amuleto, corrida pelo mesmo amuleto, abrir e fechar o hub, queda e volta, gravar e reler o estado, recomeçar a festa).

## Ordem de construção

Publicar primeiro, construir depois. O primeiro passo é um esqueleto mínimo no ar no Render (uma tela e a conexão ao vivo funcionando), aberto num iPhone e num Android pelo QR code. Só então entram as telas e as regras, publicadas aos poucos. Assim os problemas de celular de verdade (tela bloqueada, QR abrindo dentro de outro app, memória do navegador) aparecem no primeiro dia, não no último.

Isso exige que o repositório de código e a autorização do Render existam logo no início, não no fim.

## Pronto quando

- Sete abas ou celulares entram como sete pessoas diferentes e se veem ao vivo na sala.
- Um amuleto escolhido num celular apaga nos outros em menos de um segundo.
- Recarregar a página mantém a pessoa onde estava.
- Reiniciar o servidor com gente dentro mantém todos onde estavam, mesmo quem está com a tela bloqueada.
- "Recomeçar a festa" devolve todos à primeira tela com tudo livre.
- Quem conduz abre o hub e todos passam para ele, e consegue trazer todos de volta.
- Sem a chave da festa, nomes e fotos não aparecem.
- Está publicado no Render e abre pelo QR code num iPhone e num Android.

## Fica a cargo de quem constrói

- Nomes de arquivos, pastas e eventos; organização dos componentes.
- O mecanismo exato que protege as fotos com a chave.
- Detalhes de animação e do confete, desde que o resultado seja o do protótipo.
- Como gerar o QR code (pode ser uma tela simples para quem conduz mostrar).

## Depende de quem pediu o app

- Os sete nomes como devem aparecer, uma foto de rosto de cada um e quem conduz. Até chegarem, o app usa os nomes de exemplo e círculos com a inicial.
- Logo no início: criar o repositório privado no GitHub (ou dar o aval para criá-lo) e autorizar o Render nesta sessão. Nesta máquina há git e Node, mas não há a ferramenta do GitHub nem a do Render instaladas, e a pasta ainda não é um repositório.

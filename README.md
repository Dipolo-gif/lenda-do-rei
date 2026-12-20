# VTT Diorama (protótipo, etapas 1 e 2 + visual)

Mesa virtual de RPG com mapas em pixel art 2D e opção de vista 3D isométrica.
Cada jogador só vê a cena onde o próprio token está (phasing).

## Mapas 2D

Arraste seu personagem até o anel dourado e solte. Ele percorre o caminho e entra na cena de destino. Para voltar, use o portal de saída. O Mestre permanece na cena que está acompanhando.

O botão **3D** da barra de ferramentas troca a vista local. Clique em **2D** para voltar. A escolha não altera a campanha, os tokens ou a tela de outros jogadores. As duas vistas usam o mesmo estado, os mesmos mapas e as mesmas regras de movimento.

O módulo `src/maps2d` desenha o cenário em uma camada estática e anima personagens, luzes, água e portais por cima dela. A folha de sprites original `valdoria.webp` tem 4 colunas e 8 linhas de 128 px. Rode `node tools/test-maps2d.mjs` após instalar as dependências para testar os portais e a visibilidade.

## Online (Firebase + Vercel)

- **Login:** Firebase Auth com e-mail e senha.
- **Dados:** Firestore — `users/{uid}` (perfil), `users/{uid}/characters` (biblioteca de personagens),
  `campaigns/{id}` (campanha, membros, dia/noite), `campaigns/{id}/tokens` (um documento por token)
  e `campaigns/{id}/events` (chat, rolagens e pings).
- **Tempo real:** cada ação é aplicada na hora e gravada no Firestore; os outros jogadores recebem pelo
  `onSnapshot` e animam igual (o caminho do token vai junto). Código em `src/online/`.
- **Configuração:** cole o `firebaseConfig` em `src/online/config.ts` e as regras de `firestore.rules`
  no console (Firestore → Regras). Sem configuração o app roda no modo local.
- **Publicação:** Vercel, ligada ao GitHub (cada push publica sozinho).

Limitações conhecidas: as regras protegem quem é membro de cada campanha, mas dentro da campanha
qualquer membro pode alterar qualquer token (o "esconder do jogador" é só visual). Para uma mesa
entre amigos isso basta; para algo público, mover as regras do jogo para Cloud Functions.

## Rodar

```bash
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173).

## Como testar o phasing

Use os botões **A / B / C / Mestre** no canto superior esquerdo. Eles simulam quatro telas diferentes.

1. Como **A**, arraste o token vermelho até o anel dourado da **Ferraria**. A tela escurece e você entra na loja.
2. Troque para **B**: a vila continua igual e o A sumiu da rua. A plaquinha da porta mostra uma bolinha vermelha (tem alguém lá dentro).
3. Troque para **Mestre**: a barra "Cenas ativas" mostra quantos jogadores estão em cada mapa. Clique para alternar entre eles. O Mestre move qualquer token, inclusive NPCs.

Controles: **Q/E** giram a câmera 90° na vista 3D, a **roda do mouse** dá zoom e **arrastar no vazio** move o mapa.
O botão **Dia/Noite** troca a iluminação (lampiões e vaga-lumes à noite) e **Gráficos: Alto/Leve** liga ou desliga a sombra de contato (AO) para PCs mais fracos.

Ao arrastar um token aparece a **prévia do caminho** (pontilhado). Ao soltar, o personagem anda casa por casa desviando de paredes e objetos. Ele comemora quando chega em outra cena.

## Modelos 3D

Os modelos ficam em `public/models` e são da **KayKit**, de Kay Lousberg (kaylousberg.com), com licença **CC0**: uso livre, inclusive comercial.
Pacotes usados: Medieval Hexagon Pack, Dungeon Remastered e Adventurers Character Pack.
O script `tools/prep-models.mjs` converte os arquivos originais para `.glb` e corta as animações que não usamos (de 3,6 MB para ~0,45 MB por personagem).
Para adicionar um modelo: inclua no script, rode de novo e coloque o nome em `src/lib/catalog.ts`.

### Personagem próprio (ex.: a Elfa)

A Elfa (`public/models/elfa.glb`) é um modelo enviado pelo usuário, sem esqueleto. O arquivo foi otimizado de 10 MB para 2,2 MB sem diferença visível:

```bash
npx gltf-transform weld Elfa.glb w.glb
npx gltf-transform simplify w.glb s.glb --ratio 0.25 --error 0.0008
npx gltf-transform quantize s.glb public/models/elfa.glb
```

Depois é só pôr o nome em `CHARACTERS` e a altura original em `CHARACTER_NATIVE_HEIGHT` (em `src/lib/catalog.ts`).
Modelo sem animação ganha uma animação feita por código (respira, balança ao andar, pula ao comemorar). Um modelo com esqueleto e animações chamadas `Idle`, `Walking_A` e `Cheer` usa as animações dele.

## Mapas

- **Valdória, a Capital** (`src/data/capital.ts`): 49×40 casas, muralha com portão, rio com 3 pontes, castelo, catedral, quartel, Torre do Mago, praça do mercado, taverna, ferraria, bairros e moinho. 7 prédios com interior e 17 NPCs. Os jogadores começam na praça.
- **Vila de Pedraforte**: ligada à capital pela estrada (portão sul da capital ↔ fim da estrada da vila).

A capital é montada por **regras** (`src/data/builder.ts`): ruas, prédios com porta e enfeites espalhados onde sobra espaço. O builder avisa com erro se um prédio não couber.

### Por que fica leve

- Cada tela só desenha a cena onde o próprio token está; interior vazio nunca é desenhado.
- Modelos repetidos (árvores, casas, muros) são desenhados em lote (`ModelBatch.tsx`, InstancedMesh).
- À noite, só os 8 lampiões mais perto da câmera têm luz de verdade (`LampSystem.tsx`).
- Em mapa grande, a câmera começa perto do seu personagem; dá pra afastar o zoom e ver a cidade toda.

## Tokens: standee ou 3D

O padrão recomendado é **standee**: a imagem do personagem em pé (PNG/WebP com fundo transparente). O jogador troca a imagem do próprio token no botão **Imagem do token**. O Mestre clica num NPC e usa o mesmo botão. Sem imagem, o token usa um boneco 3D.

## Estrutura

```
src/
  types.ts              modelo de dados (Scene, Portal, Token...)
  data/scenes.ts        as 3 cenas de exemplo (o formato JSON definitivo)
  lib/grid.ts           conversão grid <-> mundo 3D, casas bloqueadas
  lib/rules.ts          regras puras (validar movimento, caminho, spawn livre); vão para o servidor na etapa 3
  lib/labels.ts         âncoras para os rótulos HTML
  lib/catalog.ts        lista de modelos 3D disponíveis
  store/useGame.ts      estado (zustand) + lógica do portal e do fade
  components/
    IsoCamera.tsx       câmera ortográfica isométrica + rotação de 90°
    Floor.tsx           gramado/piso em InstancedMesh (poucos draw calls) + "ilha" do diorama
    World.tsx           luz de dia/noite/interior, partículas e efeitos
    Model.tsx           carrega um .glb e ajusta ao tamanho das casas
    Character.tsx       personagem animado (parado / andando / comemorando)
    Pieces.tsx          prédios, paredes com recorte estilo The Sims, tochas, lampiões
    FlickerLight.tsx    luz que tremula como fogo
    TokenView.tsx       token arrastável, prévia do caminho e caminhada
    PortalMarker.tsx    anel do portal
    Diorama.tsx         monta uma cena (key = sceneId, então trocar de cena libera a memória)
  ui/Hud.tsx            botões, barra do Mestre, fade
  ui/LabelsLayer.tsx    nomes e placas por cima do 3D
```

## Próximas etapas

- **Etapa 3:** servidor Node + Socket.io, uma sala por cena. `moveToken` passa a enviar um evento, o servidor valida com `lib/rules.ts` e repassa só para quem está na mesma cena.
- **Etapa 4:** visão do Mestre completa (abrir uma segunda cena lado a lado, mover NPCs em várias cenas).
- **Etapa 5:** Supabase (cenas em JSON, upload de `.glb`) e editor de mapas com drag-and-drop.

# Cuthullus — mesa virtual de RPG

Mesa virtual de RPG em pixel art 2D, no navegador. Cada jogador só vê o mapa onde o
próprio personagem está (ao entrar numa casa, só a tela dele muda). O Mestre vê todos os mapas.

Online em **https://lenda-do-rei.vercel.app** (cada push no `main` publica sozinho na Vercel).

## Como jogar

- **Andar:** W A S D / setas, ou arrastar o próprio token e soltar (ele anda desviando de obstáculos).
- **Portais:** andar até o anel dourado leva para outro mapa.
- **Mestre:** botão "Adicionar personagem" (escolhe e clica no mapa), "Cenas" (ver cada mapa),
  dia/noite, e no menu de cada token: vida, condições, esconder, mandar para outro mapa, remover.
- **Régua (R), pingar (P), dados e chat** (`/r 1d20+5`).

## Mapas

Os mapas ficam em `src/data/scenes.ts`. Hoje só existe um **mapa em branco**
(os antigos — capital, vila e interiores — foram apagados e estão no histórico do Git).
Ferramentas para montar mapas: `src/data/builder.ts`.
Escala: 1 casa = 1,5 m = 48 px; personagens com 2 m (64 px).

## Personagens

- Imagem de corpo inteiro (PNG/WebP com fundo transparente), ou um dos bonecos prontos.
- As 4 personagens da mesa (`public/characters`) têm **folha de caminhada** (`*-walk.png`):
  4 linhas (frente, esquerda, direita, costas) × 4 quadros de 128×160 px.
  Para um personagem novo andar assim, gere uma folha nesse formato e registre em `src/data/characters.ts`.
- Sem folha, o mapa anima as pernas por código (corta a imagem em corpo + pernas).

## Online (Firebase + Vercel)

- **Login:** Firebase Auth com e-mail e senha (com recuperação de senha).
- **Dados:** Firestore — `users/{uid}` (perfil), `users/{uid}/characters` (biblioteca de personagens),
  `campaigns/{id}` (campanha, membros, mestres, dia/noite), `campaigns/{id}/tokens` (um documento
  por token) e `campaigns/{id}/events` (chat, rolagens e pings).
- **Tempo real:** cada ação é aplicada na hora e gravada no Firestore; os outros recebem pelo
  `onSnapshot` e animam igual. Código em `src/online/`.
- **Configuração:** `src/online/config.ts` e as regras em `firestore.rules`. Sem configuração
  (ou com `VITE_OFFLINE=1`) o app roda no modo local, salvo no navegador.

Limitações conhecidas: as regras protegem quem é membro de cada campanha, mas dentro da campanha
qualquer membro pode alterar qualquer token (o "esconder do jogador" é só visual).

## Rodar

```bash
npm install
npm run dev
node tools/test-maps2d.mjs   # testa portais, caminhos e visibilidade
```

## Estrutura

```
src/
  types.ts              modelo de dados (Scene, Portal, Token...)
  data/scenes.ts        os mapas
  data/characters.ts    personagens prontos e folhas de caminhada
  lib/grid.ts           casas, paredes e casas bloqueadas
  lib/rules.ts          regras (validar movimento, caminho, lugar livre)
  store/useGame.ts      estado da mesa (zustand) + portais
  store/useAccount.ts   conta, personagens e campanhas
  online/               Firebase (login, sincronização da mesa)
  maps2d/               desenho do mapa 2D (cenário, bonecos, animações, controles)
  ui/                   interface (barra, menus, dados, chat, telas de entrada)
```

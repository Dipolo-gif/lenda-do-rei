// ─── Modelo de dados do VTT ───────────────────────────────────────────
// Tudo que é "lógica" vive em coordenadas de GRID (casas inteiras).
// O 3D só traduz isso para posição no mundo (ver lib/grid.ts).

import type { CharacterId, ModelId } from './lib/catalog'

/** Uma casa do grid. x = coluna, y = linha (no 3D vira o eixo Z). */
export type GridPos = { x: number; y: number }

/** Lado de uma casa — usado por paredes. */
export type Side = 'n' | 's' | 'e' | 'w'

/** Giro em passos de 90°. 0 = frente virada para o sul (+Z). */
export type Rot = 0 | 1 | 2 | 3

/** Peças do cenário. A maioria é um modelo .glb do catálogo. */
export type Piece =
  /** Qualquer modelo do catálogo, ajustado para caber em w×d casas. */
  | {
      kind: 'model'
      model: ModelId
      at: GridPos
      w?: number
      d?: number
      rot?: Rot
      solid?: boolean // bloqueia a casa? (padrão: sim)
      fill?: number // quanto da área ocupa (0–1, padrão 0.92)
      y?: number // altura extra (ex.: vela em cima da mesa)
      scale?: number // escala fixa (ignora w/d/fill) — usado na muralha
    }
  /** Parede de interior na borda de uma casa (recortada estilo The Sims). */
  | { kind: 'wall'; at: GridPos; side: Side; variant?: 'plain' | 'window' | 'shelves' | 'door' | 'arched' }
  /** Tocha presa na parede, com luz que tremula. */
  | { kind: 'torch'; at: GridPos; side: Side }
  /** Lampião de rua (acende à noite). */
  | { kind: 'lamp'; at: GridPos }
  /** Peças procedurais que não existem no pacote. */
  | { kind: 'forge'; at: GridPos }
  | { kind: 'anvil'; at: GridPos }
  | { kind: 'counter'; at: GridPos; w: number }
  /** Tapete (só visual, dá pra pisar). */
  | { kind: 'rug'; at: GridPos; w: number; d: number; color: string }
  /** Trono do rei. */
  | { kind: 'throne'; at: GridPos }
  /** Banco comprido (bancos da igreja). */
  | { kind: 'bench'; at: GridPos; w: number }
  /** Bloqueio invisível (ex.: as laterais do portão da muralha). */
  | { kind: 'blocker'; at: GridPos }

/** Gatilho de teleporte: pisar em `at` leva o token para `targetScene` em `spawn`. */
export type Portal = {
  id: string
  at: GridPos
  label: string
  targetScene: string
  spawn: GridPos
}

export type Ground =
  | { kind: 'grass'; a: string; b: string; path: string } // gramado + trilhas de terra
  | { kind: 'tiles'; model: ModelId } // piso de modelo (madeira, pedra)

export type Scene = {
  id: string
  name: string
  width: number
  depth: number
  ground: Ground
  base: string // cor da "ilha" embaixo do tabuleiro
  margin: number // borda decorativa (em casas) em volta do tabuleiro
  indoor: boolean // interiores: paredes recortadas, luz quente, não mudam com dia/noite
  paths?: GridPos[] // casas de trilha (só visual)
  water?: GridPos[] // rio/lago: bloqueia a passagem, exceto onde há ponte
  blocked?: GridPos[] // casas bloqueadas extras (ex.: paredes marcadas pelo Mestre)
  pieces: Piece[]
  portals: Portal[]
}

export type Player = { id: string; name: string; color: string; tokenId: string }

export type Token = {
  id: string
  ownerId: string | null // null = NPC (só o Mestre move)
  name: string
  color: string
  model: CharacterId // boneco 3D (usado quando não há imagem)
  image?: string // imagem do standee (PNG/WebP com fundo transparente). Se existir, vence o 3D.
  sceneId: string // ← ISSO decide quem vê o token
  pos: GridPos
  hp?: { cur: number; max: number } // pontos de vida
  conditions?: ConditionId[] // envenenado, caído…
  hidden?: boolean // escondido dos jogadores (só o Mestre vê)
}

export type ConditionId = 'envenenado' | 'atordoado' | 'caido' | 'invisivel' | 'abencoado' | 'inconsciente' | 'amedrontado' | 'agarrado'

/** Mensagem do chat / rolagem de dados. */
export type ChatMessage = {
  id: string
  time: number
  who: string // nome de quem mandou
  color: string
  kind: 'chat' | 'roll' | 'system'
  text: string
  roll?: DiceResult
  secret?: boolean // rolagem secreta do Mestre
}

export type DiceResult = {
  formula: string
  parts: { die: number; values: number[]; kept: number[] }[] // ex.: 2d6 → values [3,5]
  mod: number
  total: number
  crit?: 'hit' | 'miss' // 20 ou 1 natural num d20
  mode?: 'adv' | 'dis'
}

/** Quem está olhando a tela agora (simulação local antes do multiplayer). */
export type Viewer = { kind: 'player'; playerId: string } | { kind: 'gm' }

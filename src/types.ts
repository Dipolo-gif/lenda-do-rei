// ─── Modelo de dados do VTT ───────────────────────────────────────────
// Tudo que é "lógica" vive em coordenadas de GRID (casas inteiras).
// O mapa 2D desenha cada casa com 48 px (ver src/maps2d).

import type { CharacterId, ModelId } from './lib/catalog'

/** Uma casa do grid. x = coluna, y = linha. */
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
/**
 * Combate por turnos (o Mestre declara). Fica guardado na campanha, então todo mundo vê igual.
 * Só vale para os tokens da cena onde o combate começou.
 */
export type Combat = {
  sceneId: string
  order: string[] // ids dos tokens, na ordem da iniciativa
  init: Record<string, number> // valor da iniciativa de cada um
  turn: number // posição em `order` de quem está jogando agora
  round: number
  used: number // metros que quem está jogando já andou neste turno
}

/** Áreas desenhadas no mapa (efeitos, zonas, magias). Coordenadas em casas. */
export type AreaShape = 'circle' | 'rect' | 'cone' | 'line'
export type Area = { id: string; sceneId: string; shape: AreaShape; from: GridPos; to: GridPos; color: string; by: string }

/** Estado de uma porta definido pelo Mestre: trancada, ou liberada (mesmo com guarda perto). */
export type DoorState = 'locked' | 'open'

export type Portal = {
  id: string
  at: GridPos
  label: string
  targetScene: string
  spawn: GridPos
  /** Porta dentro de uma sala: atravessa o vão sem trocar de mapa. */
  local?: boolean
  /** As duas faces de uma mesma porta compartilham a tranca. */
  doorKey?: string
  /** Casa extra de uma porta larga: tranca junto, mas sem rótulo próprio. */
  ghost?: boolean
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
  art?: {
    url: string
    crop: [number, number, number, number]
    /** Tamanho real do arquivo (antes do recorte) para limitar o zoom. */
    pixels?: [number, number]
    /** Altura visual calibrada pela escala física dos objetos da planta. */
    actorScale?: number
  }
  paths?: GridPos[] // casas de trilha (só visual)
  /** Mapas desenhados (art): casas que TAPAM a visão (paredes e prédios). Sem isso, nada tapa. */
  opaque?: GridPos[]
  water?: GridPos[] // rio/lago: bloqueia a passagem, exceto onde há ponte
  blocked?: GridPos[] // casas bloqueadas extras (ex.: paredes marcadas pelo Mestre)
  pieces: Piece[]
  portals: Portal[]
  /** Mapas de rua: prédios (x0, y0, x1, y1), para saber o que cada janela enxerga lá fora. */
  buildings?: [number, number, number, number][]
  /** Lugares de sentar com direção certa (bancos da igreja olham o altar, sofás olham a mesa...). */
  seats?: { box: [number, number, number, number]; dir: 'down' | 'left' | 'right' | 'up' }[]
}

export type Seat = GridPos & { dir: 'down' | 'left' | 'right' | 'up' }

export type Player = { id: string; name: string; color: string; tokenId: string }

export type Token = {
  id: string
  ownerId: string | null // null = NPC (só o Mestre move)
  name: string
  color: string
  model: CharacterId // boneco de pixel art (usado quando não há imagem)
  image?: string // imagem do personagem (PNG/WebP com fundo transparente). Se existir, vence o boneco.
  sceneId: string // ← ISSO decide quem vê o token
  pos: GridPos
  hp?: { cur: number; max: number } // pontos de vida
  conditions?: ConditionId[] // envenenado, caído…
  hidden?: boolean // escondido dos jogadores (só o Mestre vê)
  speed?: number // deslocamento por turno no combate, em metros (padrão 9 m)
  /** Sentado: a casa da cadeira/banco/sofá (pode ser um móvel) e para onde olha. Andar levanta. */
  seat?: Seat
  guard?: boolean // vigia: bloqueia portas a até 2 casas e avisa o Mestre quando alguém chega perto
  size?: number // tamanho no mapa (1 = normal; 0.5 pequeno, 1.5 grande, 2 enorme)
  locked?: boolean // travado: ninguém arrasta (o Mestre destrava no menu)
  prop?: boolean // objeto (baú, mesa…): sem vida, sem iniciativa
  /** folha de animação gerada da folha de sprites enviada (4 linhas × 5 ou 3 quadros) */
  sheet?: string
  sheetCols?: 3 | 5
}

export type ConditionId = 'envenenado' | 'atordoado' | 'caido' | 'invisivel' | 'abencoado' | 'inconsciente' | 'amedrontado' | 'agarrado'

/** Mensagem do chat / rolagem de dados. */
export type ChatMessage = {
  id: string
  time: number
  who: string // nome de quem mandou
  color: string
  kind: 'chat' | 'roll' | 'system' | 'whisper'
  text: string
  roll?: DiceResult
  secret?: boolean // rolagem secreta do Mestre
  // mensagem secreta (whisper): só quem mandou, quem recebe e o Mestre veem
  from?: string // id de quem mandou
  to?: string // id de quem recebe ('gm' = o Mestre)
  toName?: string
  image?: string // imagem/carta anexada (opcional)
  show?: boolean // o Mestre mostrou esta imagem: abre grande na tela de quem recebe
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


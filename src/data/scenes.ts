import { CHARACTER_PRESETS } from './characters'
import { CEDRO_SCENES, CEDRO_START } from './cedro'
import type { Player, Scene, Token } from '../types'

export const SCENES: Record<string, Scene> = Object.fromEntries(CEDRO_SCENES.map((s) => [s.id, s]))

/** Cena que o Mestre abre primeiro (e onde os jogadores chegam). */
export const START_SCENE = 'mapa_inicial'
/** Onde os personagens aparecem ao entrar na mesa. */
export const START_POS = CEDRO_START

export const PLAYERS: Player[] = [
  { id: 'A', name: 'Jogador A', color: '#e0533d', tokenId: 't_a' },
  { id: 'B', name: 'Jogador B', color: '#3d8fe0', tokenId: 't_b' },
  { id: 'C', name: 'Jogador C', color: '#e0b83d', tokenId: 't_c' },
  { id: 'D', name: 'Jogador D', color: '#4fc38a', tokenId: 't_d' },
]

// Personagens do modo de teste sem internet
const PLAYER_TOKENS: Token[] = (['knight', 'mage', 'rogue', 'elfa'] as const).map((model, i) => ({
  id: PLAYERS[i].tokenId,
  ownerId: PLAYERS[i].id,
  name: CHARACTER_PRESETS[i].name,
  image: CHARACTER_PRESETS[i].image,
  color: PLAYERS[i].color,
  model,
  sceneId: START_SCENE,
  pos: { x: START_POS.x - 2 + i, y: START_POS.y },
}))

const PLAYER_HP: Record<string, number> = { t_a: 28, t_b: 18, t_c: 21, t_d: 16 }

/** Tokens iniciais: só os personagens de teste (sem NPCs). */
export const INITIAL_TOKENS: Token[] = PLAYER_TOKENS.map((t) => {
  const max = PLAYER_HP[t.id] ?? 12
  return { ...t, hp: { cur: max, max }, conditions: [] }
})


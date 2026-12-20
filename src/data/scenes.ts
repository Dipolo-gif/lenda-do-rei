import { CHARACTER_PRESETS } from './characters'
import { line, roomWalls } from '../lib/grid'
import type { Piece, Player, Scene, Token } from '../types'
import { CAPITAL_ID, CAPITAL_NPCS, CAPITAL_SCENES, CAPITAL_STARTS } from './capital'

// ─── Cenas de exemplo ────────────────────────────────────────────────
// No futuro isso vem do Supabase como JSON. O formato já é o definitivo.

const tree = (x: number, y: number, model: 'tree_a' | 'tree_b' = 'tree_a'): Piece => ({ kind: 'model', model, at: { x, y }, fill: 0.95 })
const prop = (model: Extract<Piece, { kind: 'model' }>['model'], x: number, y: number, extra: Partial<Extract<Piece, { kind: 'model' }>> = {}): Piece => ({
  kind: 'model',
  model,
  at: { x, y },
  fill: 0.6,
  ...extra,
})

const cidade: Scene = {
  id: 'mapa_cidade',
  name: 'Vila de Pedraforte',
  width: 16,
  depth: 12,
  margin: 2,
  ground: { kind: 'grass', a: '#7fb24f', b: '#77a948', path: '#c8a56e' },
  base: '#5b4330',
  indoor: false,
  paths: [
    ...line({ x: 3, y: 5 }, { x: 3, y: 6 }),
    ...line({ x: 3, y: 6 }, { x: 12, y: 6 }),
    ...line({ x: 11, y: 4 }, { x: 11, y: 6 }),
    ...line({ x: 7, y: 6 }, { x: 7, y: 11 }),
    ...line({ x: 2, y: 7 }, { x: 3, y: 7 }),
    ...line({ x: 12, y: 6 }, { x: 15, y: 6 }),
  ],
  pieces: [
    // prédios
    { kind: 'model', model: 'blacksmith', at: { x: 2, y: 2 }, w: 3, d: 3, fill: 1 },
    { kind: 'model', model: 'tavern', at: { x: 10, y: 1 }, w: 3, d: 3, fill: 1 },
    { kind: 'model', model: 'home_a', at: { x: 6, y: 1 }, w: 2, d: 2, fill: 1 },
    { kind: 'model', model: 'home_b', at: { x: 13, y: 7 }, w: 2, d: 2, rot: 3, fill: 1 },
    { kind: 'model', model: 'market', at: { x: 1, y: 8 }, w: 3, d: 2, fill: 1 },
    { kind: 'model', model: 'well', at: { x: 8, y: 7 }, fill: 0.95 },
    // lampiões
    { kind: 'lamp', at: { x: 5, y: 5 } },
    { kind: 'lamp', at: { x: 12, y: 4 } },
    { kind: 'lamp', at: { x: 6, y: 8 } },
    // árvores
    tree(0, 0), tree(14, 1, 'tree_b'), tree(0, 5, 'tree_b'), tree(5, 11), tree(0, 11, 'tree_b'), tree(9, 4),
    { kind: 'model', model: 'trees_small', at: { x: 14, y: 9 }, w: 2, d: 2, fill: 1 },
    // objetos
    prop('barrel', 5, 2), prop('barrel', 5, 3, { fill: 0.55 }), prop('weaponrack', 5, 4, { fill: 0.7 }),
    prop('lumber', 2, 0, { w: 2, fill: 0.9 }),
    prop('crate', 9, 1), prop('sack', 9, 2, { solid: false, fill: 0.45 }),
    prop('crate', 13, 1, { fill: 0.55 }), prop('barrel', 13, 2),
    prop('wheelbarrow', 4, 9, { rot: 1, fill: 0.85 }),
    prop('bucket', 9, 7, { solid: false, fill: 0.4 }),
    prop('rock', 6, 10, { solid: false, fill: 0.5 }), prop('rock', 12, 10, { solid: false, fill: 0.4 }), prop('rock', 7, 4, { solid: false, fill: 0.35 }),
    // borda decorativa (fora do tabuleiro, só enfeite)
    tree(-2, 1), tree(-1, 4, 'tree_b'), tree(-2, 8), tree(-1, 11, 'tree_b'),
    tree(16, 0, 'tree_b'), tree(17, 4), tree(16, 9), tree(17, 11, 'tree_b'),
    tree(3, -2, 'tree_b'), tree(8, -1), tree(13, -2), tree(2, 12), tree(11, 13, 'tree_b'), tree(14, 12),
    { kind: 'model', model: 'trees_small', at: { x: 4, y: 12 }, w: 2, d: 2, fill: 1 },
    { kind: 'model', model: 'trees_small', at: { x: -2, y: -2 }, w: 2, d: 2, fill: 1 },
    { kind: 'model', model: 'trees_small', at: { x: 16, y: -2 }, w: 2, d: 2, fill: 1 },
    prop('rock', 10, -1, { fill: 0.6 }), prop('rock', -1, 6, { fill: 0.7 }), prop('rock', 17, 7, { fill: 0.6 }),
  ],
  portals: [
    { id: 'p_ferreiro', at: { x: 3, y: 5 }, label: 'Ferraria', targetScene: 'mapa_loja_ferreiro', spawn: { x: 3, y: 4 } },
    { id: 'p_taverna', at: { x: 11, y: 4 }, label: 'Taverna', targetScene: 'mapa_taverna', spawn: { x: 4, y: 5 } },
    { id: 'p_estrada', at: { x: 15, y: 6 }, label: 'Estrada → Capital', targetScene: CAPITAL_ID, spawn: { x: 24, y: 37 } },
  ],
}

const ferraria: Scene = {
  id: 'mapa_loja_ferreiro',
  name: 'Ferraria da Bruna',
  width: 7,
  depth: 6,
  margin: 0,
  ground: { kind: 'tiles', model: 'floor_stone' },
  base: '#2e2621',
  indoor: true,
  pieces: [
    ...roomWalls(7, 6, {
      door: { at: { x: 3, y: 5 }, side: 's' },
      variants: { '2,0,n': 'window', '5,0,n': 'shelves', '0,2,w': 'window' },
    }),
    { kind: 'forge', at: { x: 1, y: 0 } },
    { kind: 'anvil', at: { x: 2, y: 2 } },
    { kind: 'torch', at: { x: 0, y: 4 }, side: 'w' },
    { kind: 'torch', at: { x: 6, y: 2 }, side: 'e' },
    prop('weaponrack', 6, 1, { fill: 0.75, rot: 3 }),
    prop('barrel_large', 6, 0, { fill: 0.7 }),
    prop('chest', 6, 4, { fill: 0.75, rot: 3 }),
    prop('crates', 0, 4, { fill: 0.85 }),
    { kind: 'model', model: 'table_long', at: { x: 4, y: 2 }, w: 2, rot: 1, fill: 0.95 },
    prop('candle', 5, 2, { solid: false, fill: 0.3, y: 0.9 }),
  ],
  portals: [{ id: 'p_saida_ferraria', at: { x: 3, y: 5 }, label: 'Rua', targetScene: 'mapa_cidade', spawn: { x: 3, y: 6 } }],
}

const taverna: Scene = {
  id: 'mapa_taverna',
  name: 'Taverna do Javali Dourado',
  width: 9,
  depth: 7,
  margin: 0,
  ground: { kind: 'tiles', model: 'floor_wood' },
  base: '#2f2117',
  indoor: true,
  pieces: [
    ...roomWalls(9, 7, {
      door: { at: { x: 4, y: 6 }, side: 's' },
      variants: { '2,0,n': 'shelves', '3,0,n': 'shelves', '6,0,n': 'window', '0,3,w': 'window', '8,3,e': 'window' },
    }),
    { kind: 'counter', at: { x: 1, y: 2 }, w: 4 },
    { kind: 'model', model: 'keg', at: { x: 1, y: 0 }, w: 2, fill: 0.9 },
    prop('barrel_stack', 7, 0, { fill: 0.9 }),
    prop('barrel_large', 8, 0, { fill: 0.7 }),
    { kind: 'forge', at: { x: 0, y: 6 } }, // lareira
    { kind: 'torch', at: { x: 0, y: 1 }, side: 'w' },
    { kind: 'torch', at: { x: 8, y: 5 }, side: 'e' },
    // mesa comprida com banquinhos
    { kind: 'model', model: 'table_long', at: { x: 1, y: 4 }, w: 2, rot: 1, fill: 0.95 },
    prop('stool', 1, 5, { solid: false, fill: 0.5 }),
    prop('stool', 2, 5, { solid: false, fill: 0.5 }),
    prop('candle', 2, 4, { solid: false, fill: 0.3, y: 0.9 }),
    // mesa redonda com cadeiras
    prop('table_medium', 6, 4, { fill: 0.95 }),
    prop('chair', 5, 4, { solid: false, rot: 1, fill: 0.6 }),
    prop('chair', 7, 4, { solid: false, rot: 3, fill: 0.6 }),
    prop('candle', 6, 4, { solid: false, fill: 0.3, y: 0.9 }),
    prop('crates', 8, 6, { fill: 0.8 }),
  ],
  portals: [{ id: 'p_saida_taverna', at: { x: 4, y: 6 }, label: 'Rua', targetScene: 'mapa_cidade', spawn: { x: 11, y: 5 } }],
}

export const SCENES: Record<string, Scene> = Object.fromEntries(
  [...CAPITAL_SCENES, cidade, ferraria, taverna].map((s) => [s.id, s]),
)

/** Cena que o Mestre abre primeiro. */
export const START_SCENE = CAPITAL_ID

export const PLAYERS: Player[] = [
  { id: 'A', name: 'Jogador A', color: '#e0533d', tokenId: 't_a' },
  { id: 'B', name: 'Jogador B', color: '#3d8fe0', tokenId: 't_b' },
  { id: 'C', name: 'Jogador C', color: '#e0b83d', tokenId: 't_c' },
  { id: 'D', name: 'Jogador D', color: '#4fc38a', tokenId: 't_d' },
]

const PLAYER_TOKENS: Token[] = [
  { id: 't_a', ownerId: 'A', name: CHARACTER_PRESETS[0].name, image: CHARACTER_PRESETS[0].image, color: '#e0533d', model: 'knight', sceneId: CAPITAL_ID, pos: CAPITAL_STARTS.A },
  { id: 't_b', ownerId: 'B', name: CHARACTER_PRESETS[1].name, image: CHARACTER_PRESETS[1].image, color: '#3d8fe0', model: 'mage', sceneId: CAPITAL_ID, pos: CAPITAL_STARTS.B },
  { id: 't_c', ownerId: 'C', name: CHARACTER_PRESETS[2].name, image: CHARACTER_PRESETS[2].image, color: '#e0b83d', model: 'rogue', sceneId: CAPITAL_ID, pos: CAPITAL_STARTS.C },
  { id: 't_d', ownerId: 'D', name: CHARACTER_PRESETS[3].name, image: CHARACTER_PRESETS[3].image, color: '#4fc38a', model: 'elfa', sceneId: CAPITAL_ID, pos: CAPITAL_STARTS.D },
]

const PLAYER_HP: Record<string, number> = { t_a: 28, t_b: 18, t_c: 21, t_d: 16 }

const BASE_TOKENS: Token[] = [
  ...PLAYER_TOKENS,
  ...CAPITAL_NPCS,
  { id: 'npc_guarda', ownerId: null, name: 'Guarda', color: '#8a96a3', model: 'barbarian', sceneId: 'mapa_cidade', pos: { x: 12, y: 8 } },
  { id: 'npc_bruna', ownerId: null, name: 'Bruna', color: '#9b6bd6', model: 'barbarian', sceneId: 'mapa_loja_ferreiro', pos: { x: 3, y: 1 } },
  { id: 'npc_taverneiro', ownerId: null, name: 'Taverneiro', color: '#6b8e23', model: 'rogue_hooded', sceneId: 'mapa_taverna', pos: { x: 3, y: 1 } },
]

/** Todos os tokens com vida inicial (jogadores com valores próprios, NPCs com um padrão). */
export const INITIAL_TOKENS: Token[] = BASE_TOKENS.map((t) => {
  const max = PLAYER_HP[t.id] ?? (/Rei/.test(t.name) ? 45 : /Guard|Capit/.test(t.name) ? 22 : 12)
  return { ...t, hp: { cur: max, max }, conditions: [] }
})

import type { CharacterId, ModelId } from '../lib/catalog'
import type { GridPos, Piece, Scene, Token } from '../types'
import { MapBuilder, m, room } from './builder'

// ─── Capital: Cidade Real de Cuthullus ────────────────────────────────
// 49×40 casas, cercada por muralha, cortada por um rio com 3 pontes.
// Norte: castelo, catedral, quartel, campo de tiro, Torre do Mago.
// Sul: praça do mercado, taverna, ferraria, bairros, moinho e plantações.
// Sete prédios têm interior. Cada interior só é desenhado para quem está nele.

const W = 49
const D = 40
export const CAPITAL_ID = 'mapa_capital'

// Tamanho e porta de cada interior (a casa de chegada é logo acima da porta)
const INT = {
  castelo: { id: 'int_castelo', w: 13, d: 10, door: 6 },
  catedral: { id: 'int_catedral', w: 11, d: 9, door: 5 },
  quartel: { id: 'int_quartel', w: 10, d: 7, door: 5 },
  torre: { id: 'int_torre', w: 7, d: 7, door: 3 },
  taverna: { id: 'int_taverna_dragao', w: 10, d: 8, door: 5 },
  ferraria: { id: 'int_ferraria_real', w: 8, d: 6, door: 4 },
  casa: { id: 'int_casa_moraes', w: 6, d: 5, door: 3 },
}
const arrive = (k: keyof typeof INT): GridPos => ({ x: INT[k].door, y: INT[k].d - 2 })
const door = (k: keyof typeof INT, label: string) => ({ id: `p_${INT[k].id}`, label, to: INT[k].id, spawn: arrive(k) })

const b = new MapBuilder(W, D, 6, 42)

// ── ruas, praças e rio ───────────────────────────────────────────────
b.paveRect(23, 7, 25, 38) // avenida real (portão → castelo)
b.paveRect(19, 7, 29, 10) // pátio do castelo
b.paveRect(1, 12, 47, 13) // rua norte
b.paveRect(1, 25, 47, 26) // rua sul
b.paveRect(7, 2, 8, 37) // rua oeste
b.paveRect(40, 2, 41, 37) // rua leste
b.paveRect(16, 29, 32, 36) // praça do mercado
b.paveRect(24, 39, 24, 39) // vão do portão
b.paveRect(23, 40, 25, 45) // estrada para fora da cidade
b.waterRect(1, 19, 47, 20) // rio

// pontes (o modelo afunda 1 unidade na água, por isso o y negativo)
b.model('bridge', 7, 18, { w: 2, d: 4, fill: 1, solid: false, allowRoad: true, y: -1.5, strict: true })
b.model('bridge', 23, 18, { w: 3, d: 4, fill: 1, solid: false, allowRoad: true, y: -2.08, strict: true })
b.model('bridge', 40, 18, { w: 2, d: 4, fill: 1, solid: false, allowRoad: true, y: -1.5, strict: true })

// ── muralha ──────────────────────────────────────────────────────────
for (const [x, y] of [[0, 0], [W - 2, 0], [0, D - 2], [W - 2, D - 2]]) b.model('tower_a', x, y, { w: 2, d: 2, fill: 1, strict: true })
for (let k = 0; k < 15; k++) {
  const x = 2 + 3 * k
  b.model('city_wall', x, 0, { w: 3, scale: 1.5, strict: true })
  if (k === 7) {
    b.model('city_gate', x, D - 1, { w: 3, scale: 1.5, solid: false, allowRoad: true, strict: true })
    b.add({ kind: 'blocker', at: { x, y: D - 1 } })
    b.add({ kind: 'blocker', at: { x: x + 2, y: D - 1 } })
  } else b.model('city_wall', x, D - 1, { w: 3, scale: 1.5, strict: true })
}
for (let k = 0; k < 12; k++) {
  const y = 2 + 3 * k
  b.model('city_wall', 0, y, { d: 3, rot: 1, scale: 1.5, strict: true })
  b.model('city_wall', W - 1, y, { d: 3, rot: 1, scale: 1.5, strict: true })
}
b.portals.push({ id: 'p_portao_sul', at: { x: 24, y: D - 1 }, label: 'Portão Sul → Pedraforte', targetScene: 'mapa_cidade', spawn: { x: 14, y: 6 } })

// ── bairro norte (nobreza, castelo, igreja, quartel) ────────────────
b.building('castle', 22, 1, 5, 6, 0, door('castelo', 'Castelo'))
b.model('tower_b', 19, 2, { w: 2, d: 2, fill: 1, strict: true })
b.model('tower_b', 28, 2, { w: 2, d: 2, fill: 1, strict: true })
b.building('church', 32, 2, 4, 4, 0, door('catedral', 'Catedral'))
b.building('barracks', 12, 2, 3, 3, 0, door('quartel', 'Quartel'))
b.building('archery', 2, 2, 3, 3, 0)
b.building('tower_a', 44, 3, 2, 2, 0, door('torre', 'Torre do Mago'))
for (const [x, y] of [[20, 7], [28, 7]]) b.model('flag_blue', x, y, { fill: 1, allowRoad: true })
for (const [x, y] of [[19, 10], [29, 10]]) b.model('flag_red', x, y, { fill: 1, allowRoad: true })
for (const x of [2, 4]) b.model('target', x, 7, { rot: 2, fill: 0.8 })
b.model('tent', 5, 7, { fill: 0.8 })

const nobleHomes: [ModelId, number][] = [
  ['home_a_blue', 1], ['home_b_red', 3], ['home_a_green', 10], ['home_b_blue', 14], ['home_a_red', 17],
  ['home_b_yellow', 30], ['home_a_blue', 32], ['home_b_red', 35], ['home_a_green', 37], ['home_b_blue', 43], ['home_a_red', 45],
]
for (const [model, x] of nobleHomes) b.building(model, x, 9, 2, 2, 0)

const riverHomes: [ModelId, number][] = [
  ['home_a', 2], ['home_b', 4], ['home_a_red', 10], ['home_b_yellow', 12], ['home_a_green', 14], ['home_b_red', 16],
  ['home_a_blue', 19], ['home_b', 27], ['home_a_red', 29], ['home_b_blue', 31], ['home_a', 33], ['home_b_yellow', 35],
  ['home_a_green', 37], ['home_b_red', 45],
]
for (const [model, x] of riverHomes) b.building(model, x, 15, 2, 2, 2)
b.model('watermill', 43, 16, { w: 2, d: 2, fill: 1, strict: true })

// ── bairro sul (comércio e povo) ────────────────────────────────────
b.building('lumbermill', 2, 22, 3, 2, 0)
b.model('lumber', 5, 22, { w: 2, fill: 0.9 })
b.model('stone_pile', 5, 23, { fill: 0.8 })
const southHomes: [ModelId, number][] = [
  ['home_b', 10], ['home_a_blue', 12], ['home_b_red', 14], ['home_a', 16], ['home_b_yellow', 19],
  ['home_a_green', 27], ['home_b_blue', 29], ['home_a_red', 31], ['home_b', 36], ['home_a_blue', 43], ['home_b_red', 45],
]
for (const [model, x] of southHomes) b.building(model, x, 22, 2, 2, 0)
b.model('scaffolding', 33, 22, { w: 2, d: 2, fill: 1, strict: true })

b.building('tavern_red', 12, 29, 3, 3, 1, door('taverna', 'Taverna do Dragão'))
b.building('blacksmith_blue', 34, 29, 3, 3, 3, door('ferraria', 'Ferraria Real'))

// praça do mercado
b.model('market_blue', 17, 29, { w: 3, d: 2, fill: 1, allowRoad: true, strict: true })
b.model('market_green', 29, 29, { w: 3, d: 2, fill: 1, allowRoad: true, strict: true })
b.model('market_yellow', 17, 35, { w: 3, d: 2, rot: 2, fill: 1, allowRoad: true, strict: true })
b.model('market', 29, 35, { w: 3, d: 2, rot: 2, fill: 1, allowRoad: true, strict: true })
b.model('well_red', 24, 32, { fill: 0.95, allowRoad: true, strict: true })
b.model('stage', 20, 32, { w: 2, d: 2, fill: 1, allowRoad: true, strict: true })
for (const [mdl, x, y] of [
  ['barrel', 20, 29], ['crate', 16, 31], ['crate_long', 28, 29], ['sack', 28, 31], ['tent', 27, 32], ['tent', 27, 33],
  ['barrel', 20, 36], ['crate', 28, 36], ['pallet', 16, 34], ['bucket', 25, 33],
] as [ModelId, number, number][])
  b.model(mdl, x, y, { fill: 0.6, allowRoad: true })

const westHomes: [ModelId, number, number][] = [
  ['home_a', 1, 27], ['home_b_blue', 3, 27], ['home_a_red', 5, 27], ['home_b', 9, 27],
  ['home_a_green', 1, 31], ['home_b_yellow', 5, 31], ['home_a_blue', 9, 31],
  ['home_b_red', 1, 35], ['home_a', 3, 35], ['home_b_blue', 5, 35], ['home_a_red', 9, 35],
]
for (const [model, x, y] of westHomes) b.building(model, x, y, 2, 2, 0)
b.building('home_b_red', 3, 31, 2, 2, 0, door('casa', 'Casa dos Moraes'))

b.model('windmill', 43, 28, { w: 3, d: 2, fill: 1, strict: true })
for (const x of [42, 44, 46]) b.model('grain', x, 32, { w: 2, d: 2, fill: 1 })
for (const [model, x, y] of [['home_a_blue', 34, 33], ['home_b', 37, 33], ['home_a_red', 43, 36], ['home_b_yellow', 45, 36]] as [ModelId, number, number][])
  b.building(model, x, y, 2, 2, 0)

// ── lampiões ao longo das ruas ──────────────────────────────────────
for (const y of [11, 14, 17, 22, 24, 27, 37]) for (const x of [22, 26]) b.add({ kind: 'lamp', at: { x, y } })
for (const x of [5, 10, 16, 31, 36, 44]) for (const y of [11, 14, 24, 27]) b.add({ kind: 'lamp', at: { x, y } })
for (const [x, y] of [[15, 28], [33, 28], [15, 37], [33, 37], [9, 21], [42, 21], [6, 17], [39, 17]]) b.add({ kind: 'lamp', at: { x, y } })

// ── árvores e jardins ────────────────────────────────────────────────
const tree = (): { model: ModelId; o: { fill: number } } => ({ model: b.rand() < 0.5 ? 'tree_a' : 'tree_b', o: { fill: 0.95 } })
b.scatter(36, 6, 39, 8, 0.45, tree) // jardim da catedral
b.scatter(9, 5, 11, 8, 0.4, tree)
b.scatter(1, 1, 47, 38, 0.07, tree) // árvores soltas pela cidade
// fora da muralha: floresta e montanhas
const wild = () => {
  const r = b.rand()
  if (r < 0.18) return { model: (r < 0.09 ? 'mountain_a' : 'mountain_b') as ModelId, o: { w: 2, d: 2, fill: 1 } }
  if (r < 0.3) return { model: (r < 0.24 ? 'hills_a' : 'hills_b') as ModelId, o: { w: 2, d: 2, fill: 1 } }
  if (r < 0.55) return { model: (r < 0.42 ? 'trees_large' : 'trees_medium') as ModelId, o: { w: 2, d: 2, fill: 1 } }
  return tree()
}
b.scatter(-6, -6, W + 5, -1, 0.35, wild)
b.scatter(-6, D, W + 5, D + 5, 0.35, wild)
b.scatter(-6, 0, -1, D - 1, 0.35, wild)
b.scatter(W, 0, W + 5, D - 1, 0.35, wild)
for (const [x, y] of [[10, 19], [30, 20], [36, 19], [15, 20]]) b.pieces.push({ kind: 'model', model: 'waterlily', at: { x, y }, fill: 0.5, solid: false, y: 0.01 })

export const capital: Scene = {
  id: CAPITAL_ID,
  name: 'Cuthullus, a Capital',
  width: W,
  depth: D,
  margin: 6,
  ground: { kind: 'grass', a: '#7fb24f', b: '#77a948', path: '#c9b58f' },
  base: '#5b4330',
  indoor: false,
  paths: b.paths,
  water: b.water,
  pieces: b.pieces,
  portals: b.portals,
}

// ── interiores ───────────────────────────────────────────────────────
const exitOf = (id: string) => b.exits[id]

const T = (x: number, y: number, side: 'n' | 's' | 'e' | 'w'): Piece => ({ kind: 'torch', at: { x, y }, side })
const candle = (x: number, y: number, h = 0.9): Piece => m('candle', x, y, { solid: false, fill: 0.3, y: h })

const castelo = room({
  id: INT.castelo.id, name: 'Salão do Trono', width: INT.castelo.w, depth: INT.castelo.d, floor: 'floor_stone', base: '#2b2420',
  doorX: INT.castelo.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.castelo.id),
  variants: { '3,0,n': 'arched', '9,0,n': 'arched', '0,4,w': 'arched', '12,4,e': 'arched', '0,7,w': 'arched', '12,7,e': 'arched' },
  pieces: [
    { kind: 'rug', at: { x: 5, y: 2 }, w: 3, d: 7, color: '#8e1b2b' },
    { kind: 'throne', at: { x: 6, y: 1 } },
    m('banner_shield', 4, 0, { fill: 0.8 }), m('banner_shield', 8, 0, { fill: 0.8 }),
    m('pillar_deco', 2, 2, { fill: 0.75 }), m('pillar_deco', 2, 5, { fill: 0.75 }),
    m('pillar_deco', 10, 2, { fill: 0.75 }), m('pillar_deco', 10, 5, { fill: 0.75 }),
    m('table_feast', 2, 7, { d: 2, fill: 0.95 }), m('table_feast', 10, 7, { d: 2, fill: 0.95 }),
    candle(2, 7, 0.87), candle(10, 8, 0.87),
    m('chest_gold', 11, 1, { fill: 0.7, rot: 3 }), m('coins', 1, 1, { fill: 0.6 }),
    T(0, 2, 'w'), T(12, 2, 'e'), T(0, 6, 'w'), T(12, 6, 'e'),
  ],
})

const catedral = room({
  id: INT.catedral.id, name: 'Catedral da Luz', width: INT.catedral.w, depth: INT.catedral.d, floor: 'floor_stone', base: '#2b2622',
  doorX: INT.catedral.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.catedral.id),
  variants: { '0,2,w': 'arched', '0,5,w': 'arched', '10,2,e': 'arched', '10,5,e': 'arched', '2,0,n': 'arched', '8,0,n': 'arched' },
  pieces: [
    { kind: 'rug', at: { x: 5, y: 2 }, w: 1, d: 6, color: '#2d4b8e' },
    { kind: 'counter', at: { x: 4, y: 1 }, w: 3 },
    candle(4, 1, 0.83), candle(6, 1, 0.83),
    m('banner_blue', 2, 0, { fill: 0.8 }), m('banner_blue', 8, 0, { fill: 0.8 }),
    m('column', 1, 2, { fill: 0.6 }), m('column', 9, 2, { fill: 0.6 }), m('column', 1, 6, { fill: 0.6 }), m('column', 9, 6, { fill: 0.6 }),
    ...[3, 4, 5].flatMap((y): Piece[] => [
      { kind: 'bench', at: { x: 2, y }, w: 3 },
      { kind: 'bench', at: { x: 6, y }, w: 3 },
    ]),
    T(0, 7, 'w'), T(10, 7, 'e'),
  ],
})

const quartel = room({
  id: INT.quartel.id, name: 'Quartel da Guarda', width: INT.quartel.w, depth: INT.quartel.d, floor: 'floor_stone', base: '#2a2420',
  doorX: INT.quartel.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.quartel.id),
  variants: { '2,0,n': 'window', '7,0,n': 'window' },
  pieces: [
    ...[1, 3, 6, 8].map((x) => m('bed_floor', x, 0, { d: 2, fill: 0.9 })),
    m('chest', 2, 0, { fill: 0.6 }), m('chest', 7, 0, { fill: 0.6 }),
    m('weaponrack', 0, 3, { rot: 1, fill: 0.8 }), m('weaponrack', 0, 4, { rot: 1, fill: 0.8 }),
    m('table_long', 4, 3, { w: 2, rot: 1, fill: 0.95 }),
    m('stool', 4, 4, { solid: false, fill: 0.5 }), m('stool', 5, 4, { solid: false, fill: 0.5 }),
    candle(4, 3),
    m('barrel_large', 9, 5, { fill: 0.7 }), m('crates', 9, 4, { fill: 0.8 }),
    T(0, 1, 'w'), T(9, 2, 'e'),
  ],
})

const torre = room({
  id: INT.torre.id, name: 'Torre do Mago', width: INT.torre.w, depth: INT.torre.d, floor: 'floor_stone', base: '#251f2b',
  doorX: INT.torre.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.torre.id),
  variants: { '1,0,n': 'shelves', '2,0,n': 'shelves', '4,0,n': 'shelves', '5,0,n': 'shelves', '0,2,w': 'shelves', '6,2,e': 'window' },
  pieces: [
    { kind: 'rug', at: { x: 2, y: 2 }, w: 3, d: 3, color: '#4b2d7a' },
    m('table_medium', 3, 3, { fill: 0.9 }), candle(3, 3),
    m('stool', 3, 4, { solid: false, fill: 0.5 }),
    m('box_stack', 5, 1, { fill: 0.8 }), m('crates', 1, 5, { fill: 0.8 }), m('chest_gold', 5, 5, { fill: 0.7, rot: 3 }),
    T(0, 4, 'w'), T(6, 4, 'e'),
  ],
})

const tavernaDragao = room({
  id: INT.taverna.id, name: 'Taverna do Dragão', width: INT.taverna.w, depth: INT.taverna.d, floor: 'floor_wood', base: '#2f2117',
  doorX: INT.taverna.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.taverna.id),
  variants: { '2,0,n': 'shelves', '3,0,n': 'shelves', '7,0,n': 'window', '0,4,w': 'window', '9,4,e': 'window' },
  pieces: [
    { kind: 'counter', at: { x: 1, y: 2 }, w: 4 },
    m('keg', 1, 0, { w: 2, fill: 0.9 }), m('barrel_stack', 8, 0, { fill: 0.9 }), m('barrel_large', 9, 0, { fill: 0.7 }),
    { kind: 'forge', at: { x: 9, y: 7 } },
    m('table_long', 1, 5, { w: 2, rot: 1, fill: 0.95 }),
    m('stool', 1, 6, { solid: false, fill: 0.5 }), m('stool', 2, 6, { solid: false, fill: 0.5 }), candle(2, 5),
    m('table_medium', 6, 4, { fill: 0.95 }),
    m('chair', 5, 4, { solid: false, rot: 1, fill: 0.6 }), m('chair', 7, 4, { solid: false, rot: 3, fill: 0.6 }), candle(6, 4),
    m('table_medium', 8, 5, { fill: 0.95 }), m('chair', 8, 6, { solid: false, rot: 2, fill: 0.6 }),
    T(0, 1, 'w'), T(9, 2, 'e'),
  ],
})

const ferrariaReal = room({
  id: INT.ferraria.id, name: 'Ferraria Real', width: INT.ferraria.w, depth: INT.ferraria.d, floor: 'floor_stone', base: '#2e2621',
  doorX: INT.ferraria.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.ferraria.id),
  variants: { '3,0,n': 'window', '6,0,n': 'shelves' },
  pieces: [
    { kind: 'forge', at: { x: 1, y: 0 } }, { kind: 'anvil', at: { x: 2, y: 2 } },
    m('weaponrack', 7, 1, { rot: 3, fill: 0.8 }), m('barrel_large', 7, 0, { fill: 0.7 }),
    m('chest', 7, 4, { rot: 3, fill: 0.75 }), m('crates', 0, 4, { fill: 0.85 }),
    m('table_long', 4, 2, { w: 2, rot: 1, fill: 0.95 }), candle(5, 2),
    T(0, 2, 'w'), T(7, 3, 'e'),
  ],
})

const casaMoraes = room({
  id: INT.casa.id, name: 'Casa dos Moraes', width: INT.casa.w, depth: INT.casa.d, floor: 'floor_wood', base: '#2f2117',
  doorX: INT.casa.door, exitTo: CAPITAL_ID, exitSpawn: exitOf(INT.casa.id),
  variants: { '1,0,n': 'window', '4,0,n': 'shelves' },
  pieces: [
    m('bed', 0, 0, { w: 2, d: 2, fill: 0.95 }),
    m('table_medium', 3, 2, { fill: 0.9 }), candle(3, 2),
    m('chair', 2, 2, { solid: false, rot: 1, fill: 0.6 }), m('chair', 4, 2, { solid: false, rot: 3, fill: 0.6 }),
    m('barrel_small', 5, 0, { fill: 0.7 }),
    T(5, 1, 'e'),
  ],
})

export const CAPITAL_SCENES: Scene[] = [capital, castelo, catedral, quartel, torre, tavernaDragao, ferrariaReal, casaMoraes]

// ── NPCs ─────────────────────────────────────────────────────────────
const npc = (id: string, name: string, model: CharacterId, color: string, sceneId: string, x: number, y: number): Token => {
  const pos = sceneId === CAPITAL_ID ? b.freeNear(x, y) : { x, y }
  if (sceneId === CAPITAL_ID) b.takenTokenCell(pos)
  return { id, ownerId: null, name, model, color, sceneId, pos }
}

/** Onde cada jogador começa na capital (na praça do mercado). */
export const CAPITAL_STARTS: Record<string, GridPos> = {}
for (const [pid, x, y] of [['A', 22, 34], ['B', 24, 34], ['C', 26, 34], ['D', 24, 36]] as [string, number, number][]) {
  CAPITAL_STARTS[pid] = b.freeNear(x, y)
  b.takenTokenCell(CAPITAL_STARTS[pid])
}

export const CAPITAL_NPCS: Token[] = [
  npc('npc_guarda_portao1', 'Guarda do Portão', 'knight', '#8a96a3', CAPITAL_ID, 22, 37),
  npc('npc_guarda_portao2', 'Guarda do Portão', 'barbarian', '#8a96a3', CAPITAL_ID, 26, 37),
  npc('npc_guarda_castelo1', 'Guarda Real', 'knight', '#3d6fe0', CAPITAL_ID, 23, 9),
  npc('npc_guarda_castelo2', 'Guarda Real', 'knight', '#3d6fe0', CAPITAL_ID, 25, 9),
  npc('npc_mercadora', 'Mercadora Iara', 'rogue_hooded', '#c7663b', CAPITAL_ID, 18, 31),
  npc('npc_mercador', 'Mercador Tobias', 'rogue_hooded', '#c7663b', CAPITAL_ID, 30, 31),
  npc('npc_bardo', 'Bardo Lino', 'rogue', '#d6a43b', CAPITAL_ID, 21, 34),
  npc('npc_rei', 'Rei Aldric', 'knight', '#d4a73a', INT.castelo.id, 6, 2),
  npc('npc_guarda_trono1', 'Guarda Real', 'barbarian', '#3d6fe0', INT.castelo.id, 4, 8),
  npc('npc_guarda_trono2', 'Guarda Real', 'barbarian', '#3d6fe0', INT.castelo.id, 8, 8),
  npc('npc_padre', 'Padre Anselmo', 'mage', '#e8e2cf', INT.catedral.id, 5, 2),
  npc('npc_capitao', 'Capitã Rhea', 'barbarian', '#9e1b2c', INT.quartel.id, 6, 3),
  npc('npc_eldrin', 'Mestre Eldrin', 'mage', '#7a4bd6', INT.torre.id, 3, 1),
  npc('npc_taverneira', 'Taverneira Nina', 'rogue_hooded', '#6b8e23', INT.taverna.id, 3, 1),
  npc('npc_bardo2', 'Menestrel Caio', 'rogue', '#d6a43b', INT.taverna.id, 7, 2),
  npc('npc_brom', 'Ferreiro Brom', 'barbarian', '#9b6bd6', INT.ferraria.id, 3, 1),
  npc('npc_lucia', 'Dona Lúcia Moraes', 'rogue_hooded', '#c75b8a', INT.casa.id, 3, 1),
]

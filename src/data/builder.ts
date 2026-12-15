import type { ModelId } from '../lib/catalog'
import { footprint, key, roomWalls } from '../lib/grid'
import type { GridPos, Piece, Portal, Rot, Scene, Side } from '../types'

// ─── Ferramentas para montar mapas grandes por código ────────────────
// Em vez de escrever 600 peças à mão, a cidade é descrita por "regras":
// ruas, prédios, e enfeites espalhados onde sobrar espaço.

/** Gerador de números "aleatórios" com semente fixa: a cidade sai sempre igual. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type ModelOpts = { w?: number; d?: number; rot?: Rot; fill?: number; solid?: boolean; scale?: number; y?: number }

export class MapBuilder {
  pieces: Piece[] = []
  portals: Portal[] = []
  private solid = new Set<string>()
  private road = new Set<string>()
  private reserved = new Set<string>() // portas e calçadas na frente delas
  water: GridPos[] = []
  /** cena do interior → casa onde quem sai dele aparece (na frente da porta) */
  exits: Record<string, GridPos> = {}
  rand: () => number

  width: number
  depth: number
  margin: number

  constructor(width: number, depth: number, margin: number, seed = 7) {
    this.width = width
    this.depth = depth
    this.margin = margin
    this.rand = seeded(seed)
  }

  inside = (p: GridPos) => p.x >= 0 && p.y >= 0 && p.x < this.width && p.y < this.depth
  inWorld = (p: GridPos) =>
    p.x >= -this.margin && p.y >= -this.margin && p.x < this.width + this.margin && p.y < this.depth + this.margin
  isFree = (p: GridPos, allowRoad = false) =>
    !this.solid.has(key(p)) && !this.reserved.has(key(p)) && (allowRoad || !this.road.has(key(p)))
  isRoad = (p: GridPos) => this.road.has(key(p))

  /** Rua/praça: retângulo de casas de terra batida (onde não se constrói). */
  paveRect(x0: number, y0: number, x1: number, y1: number) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) this.road.add(key({ x, y }))
  }
  waterRect(x0: number, y0: number, x1: number, y1: number) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) this.water.push({ x, y })
  }
  get paths(): GridPos[] {
    return [...this.road].map((k) => {
      const [x, y] = k.split(',').map(Number)
      return { x, y }
    })
  }

  /** Coloca um modelo. `strict` = erro se não couber (prédios); senão só pula (enfeites). */
  model(model: ModelId, x: number, y: number, o: ModelOpts & { allowRoad?: boolean; strict?: boolean } = {}) {
    const piece: Piece = { kind: 'model', model, at: { x, y }, ...o }
    delete (piece as { allowRoad?: boolean }).allowRoad
    delete (piece as { strict?: boolean }).strict
    const cells = footprint(piece)
    const ok = cells.every((c) => this.inWorld(c) && this.isFree(c, o.allowRoad))
    if (!ok) {
      if (o.strict) throw new Error(`Não coube: ${model} em ${x},${y}`)
      return false
    }
    if (o.solid !== false) for (const c of cells) this.solid.add(key(c))
    this.pieces.push(piece)
    return true
  }

  /** Peça qualquer (lampião, bloqueio…) numa casa livre. */
  add(piece: Piece, allowRoad = false) {
    if (!this.isFree(piece.at, allowRoad)) return false
    if (piece.kind !== 'rug') this.solid.add(key(piece.at))
    this.pieces.push(piece)
    return true
  }

  /**
   * Prédio com a frente virada para `rot` (0 sul, 1 leste, 2 norte, 3 oeste).
   * Reserva a casa da porta. Se tiver interior, cria o portal e devolve
   * a casa onde quem sai do interior deve aparecer.
   */
  building(
    model: ModelId,
    x: number,
    y: number,
    w: number,
    d: number,
    rot: Rot = 0,
    door?: { label: string; to: string; spawn: GridPos; id: string },
  ) {
    this.model(model, x, y, { w, d, rot, fill: 1, strict: true })
    const front: Record<Rot, [GridPos, GridPos]> = {
      0: [{ x: x + Math.floor(w / 2), y: y + d }, { x: 0, y: 1 }],
      1: [{ x: x + w, y: y + Math.floor(d / 2) }, { x: 1, y: 0 }],
      2: [{ x: x + Math.floor(w / 2), y: y - 1 }, { x: 0, y: -1 }],
      3: [{ x: x - 1, y: y + Math.floor(d / 2) }, { x: -1, y: 0 }],
    }
    const [at, step] = front[rot]
    const out = { x: at.x + step.x, y: at.y + step.y }
    if (door) {
      this.exits[door.to] = out
      this.portals.push({ id: door.id, at, label: door.label, targetScene: door.to, spawn: door.spawn })
      this.road.add(key(at)) // calçada na porta
    }
    this.reserved.add(key(at))
    this.reserved.add(key(out))
    return out
  }

  /** Espalha enfeites em casas livres (com chance `p` por casa) dentro de um retângulo. */
  scatter(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    p: number,
    pick: () => { model: ModelId; o?: ModelOpts },
  ) {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (this.rand() > p) continue
        const { model, o } = pick()
        this.model(model, x, y, o)
      }
  }

  /** Casa livre mais perto de (x, y) — para posicionar tokens sem cair em cima de nada. */
  freeNear(x: number, y: number): GridPos {
    for (let r = 0; r < 8; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++) {
          const p = { x: x + dx, y: y + dy }
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && this.inside(p) && !this.solid.has(key(p)) && !this.reserved.has(key(p)))
            return p
        }
    return { x, y }
  }

  takenTokenCell(p: GridPos) {
    this.reserved.add(key(p))
  }
}

/** Interior padrão: sala com paredes, porta no sul e portal de saída. */
export function room(o: {
  id: string
  name: string
  width: number
  depth: number
  floor: 'floor_wood' | 'floor_stone'
  base: string
  doorX: number
  exitTo: string
  exitSpawn: GridPos
  variants?: Record<string, 'window' | 'shelves' | 'arched'>
  pieces: Piece[]
}): Scene {
  const door = { at: { x: o.doorX, y: o.depth - 1 }, side: 's' as Side }
  return {
    id: o.id,
    name: o.name,
    width: o.width,
    depth: o.depth,
    margin: 0,
    ground: { kind: 'tiles', model: o.floor },
    base: o.base,
    indoor: true,
    pieces: [...roomWalls(o.width, o.depth, { door, variants: o.variants }), ...o.pieces],
    portals: [{ id: `${o.id}_saida`, at: door.at, label: 'Rua', targetScene: o.exitTo, spawn: o.exitSpawn }],
  }
}

/** Atalho para peças de modelo dentro de interiores. */
export const m = (model: ModelId, x: number, y: number, o: ModelOpts = {}): Piece => ({
  kind: 'model',
  model,
  at: { x, y },
  fill: 0.85,
  ...o,
})

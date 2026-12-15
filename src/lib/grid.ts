import type { GridPos, Piece, Scene, Side } from '../types'

/** Tamanho de uma casa no mundo 3D. */
export const TILE = 1

/** Centro da casa no mundo (o tabuleiro fica centrado na origem). */
export function gridToWorld(p: GridPos, scene: Scene): [number, number, number] {
  return [(p.x + 0.5 - scene.width / 2) * TILE, 0, (p.y + 0.5 - scene.depth / 2) * TILE]
}

export function worldToGrid(wx: number, wz: number, scene: Scene): GridPos {
  return {
    x: Math.floor(wx / TILE + scene.width / 2),
    y: Math.floor(wz / TILE + scene.depth / 2),
  }
}

export const samePos = (a: GridPos, b: GridPos) => a.x === b.x && a.y === b.y
export const key = (p: GridPos) => `${p.x},${p.y}`

export function inBounds(p: GridPos, scene: Scene) {
  return p.x >= 0 && p.y >= 0 && p.x < scene.width && p.y < scene.depth
}

/** Casas que cada peça cobre (w×d a partir de `at`). */
export function footprint(piece: Piece): GridPos[] {
  const w = 'w' in piece && piece.w ? piece.w : 1
  const d = 'd' in piece && piece.d ? piece.d : 1
  const cells: GridPos[] = []
  for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < d; dy++) cells.push({ x: piece.at.x + dx, y: piece.at.y + dy })
  return cells
}

/** Casas que cada peça BLOQUEIA (paredes, tochas e tapetes não bloqueiam). */
export function pieceCells(piece: Piece): GridPos[] {
  switch (piece.kind) {
    case 'model':
      return piece.solid === false ? [] : footprint(piece)
    case 'counter':
    case 'bench':
      return footprint(piece)
    case 'wall':
    case 'torch':
    case 'rug':
      return []
    default:
      return [piece.at]
  }
}

/**
 * Conjunto de casas bloqueadas da cena. Água bloqueia, ponte libera, e as
 * paredes pintadas pelo Mestre também bloqueiam. O cache é por OBJETO de cena:
 * quando o Mestre edita, nasce um objeto novo e o cache se refaz sozinho.
 */
const blockedCache = new WeakMap<Scene, Set<string>>()
export function blockedCells(scene: Scene): Set<string> {
  let set = blockedCache.get(scene)
  if (!set) {
    set = new Set([...scene.pieces.flatMap(pieceCells), ...(scene.blocked ?? [])].map(key))
    const bridges = new Set(
      scene.pieces.filter((p) => p.kind === 'model' && p.model === 'bridge').flatMap(footprint).map(key),
    )
    for (const w of scene.water ?? []) if (!bridges.has(key(w))) set.add(key(w))
    blockedCache.set(scene, set)
  }
  return set
}

/** Normal "para fora" de cada lado, no plano XZ. */
export const SIDE_NORMAL: Record<Side, [number, number]> = {
  n: [0, -1],
  s: [0, 1],
  e: [1, 0],
  w: [-1, 0],
}

/** Paredes em volta de uma sala w×d. `door` vira um vão com batente; `variants` troca paredes específicas. */
export function roomWalls(
  w: number,
  d: number,
  opts: { door?: { at: GridPos; side: Side }; variants?: Record<string, 'window' | 'shelves' | 'arched'> } = {},
) {
  const walls: Piece[] = []
  const push = (x: number, y: number, side: Side) => {
    const isDoor = opts.door && opts.door.at.x === x && opts.door.at.y === y && opts.door.side === side
    const variant = isDoor ? 'door' : (opts.variants?.[`${x},${y},${side}`] ?? 'plain')
    walls.push({ kind: 'wall', at: { x, y }, side, variant })
  }
  for (let x = 0; x < w; x++) {
    push(x, 0, 'n')
    push(x, d - 1, 's')
  }
  for (let y = 0; y < d; y++) {
    push(0, y, 'w')
    push(w - 1, y, 'e')
  }
  return walls
}

/** Casas em linha reta (para desenhar trilhas). */
export function line(a: GridPos, b: GridPos): GridPos[] {
  const out: GridPos[] = []
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))
  for (let i = 0; i <= n; i++)
    out.push({ x: Math.round(a.x + ((b.x - a.x) * i) / (n || 1)), y: Math.round(a.y + ((b.y - a.y) * i) / (n || 1)) })
  return out
}

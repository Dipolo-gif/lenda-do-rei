import type { GridPos, Portal, Scene, Token, Viewer } from '../types'
import { blockedCells, inBounds, key, samePos } from './grid'

// ─── Regras do jogo (puras, sem React) ───────────────────────────────
// Este arquivo é pensado para ser reaproveitado no SERVIDOR na etapa 3:
// o servidor roda as mesmas funções para validar cada movimento.

/** Velocidade de caminhada (casas por segundo). Cliente e servidor usam a mesma. */
export const WALK_SPEED = 3.4

export type MoveCheck = { ok: false; reason: string } | { ok: true; portal: Portal | null; path: GridPos[] }

export function canControl(viewer: Viewer, token: Token) {
  return viewer.kind === 'gm' || token.ownerId === viewer.playerId
}

function occupied(tokens: Record<string, Token>, sceneId: string, pos: GridPos, ignoreId?: string) {
  return Object.values(tokens).some((t) => t.id !== ignoreId && t.sceneId === sceneId && samePos(t.pos, pos))
}

const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
]

/**
 * Caminho mais curto no grid (BFS, 8 direções, sem cortar quina).
 * Portais só podem ser o destino final, nunca o meio do caminho.
 * `tokens` = null ignora outros tokens (usado só para animação).
 */
export function findPath(
  scene: Scene,
  from: GridPos,
  to: GridPos,
  tokens: Record<string, Token> | null,
  tokenId?: string,
): GridPos[] | null {
  if (samePos(from, to)) return [from]
  const blocked = blockedCells(scene)
  const portalCells = new Set(scene.portals.map((p) => key(p.at)))
  const tokenCells = new Set(
    tokens ? Object.values(tokens).filter((t) => t.sceneId === scene.id && t.id !== tokenId).map((t) => key(t.pos)) : [],
  )
  const walkable = (p: GridPos) => {
    if (!inBounds(p, scene) || blocked.has(key(p))) return false
    if (samePos(p, to)) return true
    return !portalCells.has(key(p)) && !tokenCells.has(key(p))
  }

  const prev = new Map<string, GridPos | null>([[key(from), null]])
  const queue: GridPos[] = [from]
  while (queue.length) {
    const cur = queue.shift()!
    if (samePos(cur, to)) break
    for (const [dx, dy] of DIRS) {
      const next = { x: cur.x + dx, y: cur.y + dy }
      if (prev.has(key(next)) || !walkable(next)) continue
      // diagonal só se as duas casas laterais estiverem livres (não corta quina de parede)
      if (dx && dy && (blocked.has(key({ x: cur.x + dx, y: cur.y })) || blocked.has(key({ x: cur.x, y: cur.y + dy })))) continue
      prev.set(key(next), cur)
      queue.push(next)
    }
  }
  if (!prev.has(key(to))) return null
  const path: GridPos[] = []
  for (let p: GridPos | null = to; p; p = prev.get(key(p)) ?? null) path.unshift(p)
  return path
}

/** Comprimento do caminho em casas (diagonal conta ~1,41). */
export function pathLength(path: GridPos[]) {
  let len = 0
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y)
  return len
}

export function checkMove(tokens: Record<string, Token>, scene: Scene, tokenId: string, to: GridPos): MoveCheck {
  if (!inBounds(to, scene)) return { ok: false, reason: 'fora do mapa' }
  if (blockedCells(scene).has(key(to))) return { ok: false, reason: 'casa bloqueada' }
  if (occupied(tokens, scene.id, to, tokenId)) return { ok: false, reason: 'casa ocupada' }
  const path = findPath(scene, tokens[tokenId].pos, to, tokens, tokenId)
  if (!path) return { ok: false, reason: 'sem caminho até lá' }
  const portal = scene.portals.find((p) => samePos(p.at, to)) ?? null
  return { ok: true, portal, path }
}

/** Acha a casa livre mais próxima do spawn (se alguém já estiver parado nele). */
export function freeCellNear(tokens: Record<string, Token>, scene: Scene, spawn: GridPos, tokenId: string): GridPos {
  const blocked = blockedCells(scene)
  const portalCells = new Set(scene.portals.map((p) => key(p.at)))
  const isFree = (p: GridPos) =>
    inBounds(p, scene) && !blocked.has(key(p)) && !portalCells.has(key(p)) && !occupied(tokens, scene.id, p, tokenId)

  for (let r = 0; r <= 4; r++)
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
        const p = { x: spawn.x + dx, y: spawn.y + dy }
        if (isFree(p)) return p
      }
  return spawn
}

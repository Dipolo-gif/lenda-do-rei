import type { Combat, DoorState, GridPos, Portal, Scene, Seat, Side, Token, Viewer } from '../types'
import { blockedCells, inBounds, key, samePos } from './grid'
import { opaqueGrid } from './vision'

// ─── Regras do jogo (puras, sem React) ───────────────────────────────
// Este arquivo é pensado para ser reaproveitado no SERVIDOR na etapa 3:
// o servidor roda as mesmas funções para validar cada movimento.

/** Velocidade de caminhada (casas por segundo). Cliente e servidor usam a mesma. */
export const WALK_SPEED = 3.4
export const actorScaleOf = (scene?: Scene) => scene?.art?.actorScale ?? 1
export const walkSpeedFor = (scene?: Scene) => WALK_SPEED * actorScaleOf(scene)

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
 * Telhados: nos mapas de rua, o que é sólido E tapa a visão (casas, prédios, muros)
 * pode ser escalado. Dá pra andar por cima e descer de novo. Dentro de casa, não.
 */
const climbCache = new WeakMap<Scene, Set<string>>()
export function climbCells(scene: Scene): Set<string> {
  let set = climbCache.get(scene)
  if (!set) {
    set = new Set<string>()
    if (!scene.indoor) {
      const opaque = opaqueGrid(scene), blocked = blockedCells(scene)
      const water = new Set((scene.water ?? []).map(key))
      for (const k of blocked) {
        const [x, y] = k.split(',').map(Number)
        if (!water.has(k) && opaque[y * scene.width + x]) set.add(k)
      }
    }
    climbCache.set(scene, set)
  }
  return set
}
export const onRoof = (scene: Scene | undefined, p: GridPos) => !!scene && climbCells(scene).has(key(p))

/** Trancas internas afetam o caminho, mas o Mestre ainda pode passar. */
function movementBlocks(scene: Scene, tokens: Record<string, Token> | null, doors?: Record<string, DoorState>) {
  const base = blockedCells(scene)
  if (!doors) return base
  const sealed = scene.portals.filter(p => p.local && doorStatus(scene, p, tokens ?? {}, doors).blocked)
  return sealed.length ? new Set([...base, ...sealed.map(p => key(p.at))]) : base
}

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
  doors?: Record<string, DoorState>,
): GridPos[] | null {
  if (samePos(from, to)) return [from]
  let blocked = movementBlocks(scene, tokens, doors)
  // subindo num telhado (ou já em cima dele): as casas/prédios viram chão
  const climb = climbCells(scene)
  if (climb.has(key(to)) || climb.has(key(from))) blocked = new Set([...blocked].filter((k) => !climb.has(k)))
  const portalCells = new Set(scene.portals.filter(p => !p.local).map((p) => key(p.at)))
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
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]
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

export function checkMove(tokens: Record<string, Token>, scene: Scene, tokenId: string, to: GridPos, doors?: Record<string, DoorState>): MoveCheck {
  if (!inBounds(to, scene)) return { ok: false, reason: 'fora do mapa' }
  if (movementBlocks(scene, tokens, doors).has(key(to)) && !climbCells(scene).has(key(to))) return { ok: false, reason: 'passagem bloqueada' }
  if (occupied(tokens, scene.id, to, tokenId)) return { ok: false, reason: 'casa ocupada' }
  const path = findPath(scene, tokens[tokenId].pos, to, tokens, tokenId, doors)
  if (!path) return { ok: false, reason: 'sem caminho até lá' }
  const portal = scene.portals.find((p) => !p.local && samePos(p.at, to)) ?? null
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

// ─── Combate ─────────────────────────────────────────────────────────

/** 1 casa = 1,5 m. No combate, andar na diagonal também custa 1 casa (como no D&D 5e). */
export const METERS_PER_CELL = 1.5
/** A malha fina das plantas permite passos menores em metros. */
export const metersPerCell = (scene?: Scene) => METERS_PER_CELL / actorScaleOf(scene)
/** Deslocamento padrão por turno. */
export const BASE_SPEED_M = 9
export const speedOf = (t: Token) => t.speed ?? BASE_SPEED_M
/** Metros que um caminho gasta. */
export const pathMeters = (path: GridPos[], scene?: Scene) => {
  // escalar (passo da rua para o telhado) custa o dobro
  const climb = scene ? climbCells(scene) : null
  let steps = 0
  for (let i = 1; i < path.length; i++)
    steps += climb && climb.has(key(path[i])) && !climb.has(key(path[i - 1])) ? 2 : 1
  return steps * metersPerCell(scene)
}
/** "4,5 m" */
export const fmtM = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1).replace('.', ',')} m`

/** Situação de um token no combate: está lutando? é a vez dele? quantos metros ainda pode andar? */
export function combatStatus(combat: Combat | null, token: Token) {
  const inCombat = !!combat && combat.sceneId === token.sceneId && combat.order.includes(token.id)
  const myTurn = inCombat && combat!.order[combat!.turn] === token.id
  const left = myTurn ? Math.max(0, speedOf(token) - combat!.used) : 0
  return { inCombat, myTurn, left }
}

/**
 * Casas que o token alcança andando no máximo `maxSteps` casas
 * (mesmas regras do caminho: não atravessa paredes, gente nem quinas).
 */
export function reachableCells(scene: Scene, tokens: Record<string, Token>, tokenId: string, maxSteps: number, doors?: Record<string, DoorState>) {
  const from = tokens[tokenId].pos
  const blocked = movementBlocks(scene, tokens, doors)
  const portalCells = new Set(scene.portals.filter(p => !p.local).map((p) => key(p.at)))
  const tokenCells = new Set(Object.values(tokens).filter((t) => t.sceneId === scene.id && t.id !== tokenId).map((t) => key(t.pos)))
  const dist = new Map<string, number>([[key(from), 0]])
  const queue: GridPos[] = [from]
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]
    const d = dist.get(key(cur))!
    if (d >= maxSteps || portalCells.has(key(cur)) && d > 0) continue // portal: dá para entrar, não para atravessar
    for (const [dx, dy] of DIRS) {
      const next = { x: cur.x + dx, y: cur.y + dy }
      const k = key(next)
      if (dist.has(k) || !inBounds(next, scene) || blocked.has(k) || tokenCells.has(k)) continue
      if (dx && dy && (blocked.has(key({ x: cur.x + dx, y: cur.y })) || blocked.has(key({ x: cur.x, y: cur.y + dy })))) continue
      dist.set(k, d + 1)
      queue.push(next)
    }
  }
  dist.delete(key(from))
  return new Set(dist.keys())
}

// ─── Olhar pela janela / porta ───────────────────────────────────────

/**
 * Dentro de uma casa, perto (até 1 casa) de uma janela ou da porta de saída,
 * o jogador pode espiar o lado de fora: devolve qual mapa e onde centralizar.
 */
export function peekFrom(scene: Scene, pos: GridPos, scenes: Record<string, Scene>, doors: Record<string, DoorState> = {}) {
  if (!scene.indoor) return null
  const r = Math.max(1, Math.round(actorScaleOf(scene) * 0.8)) // ~1,2 m, na escala do mapa
  const near = (p: GridPos) => Math.max(Math.abs(p.x - pos.x), Math.abs(p.y - pos.y)) <= r
  const exits = scene.portals.filter((p) => scenes[p.targetScene] && !scenes[p.targetScene].indoor)
  const door = exits.find((p) => near(p.at) && doors[p.doorKey ?? p.id] !== 'locked') // porta trancada não deixa ver
  if (door) return { kind: 'porta' as const, sceneId: door.targetScene, center: door.spawn }
  const win = scene.pieces.find((p) => p.kind === 'wall' && (p.variant === 'window' || p.variant === 'arched') && near(p.at))
  if (win && win.kind === 'wall' && exits[0])
    return {
      kind: 'janela' as const, sceneId: exits[0].targetScene, center: windowView(scene, win.at, win.side, exits[0], scenes),
      where: ({ s: 'da frente', n: 'dos fundos', w: 'do lado esquerdo', e: 'do lado direito' } as const)[win.side],
    }
  return null
}

/**
 * O que se vê por uma janela: o ponto da rua do lado daquela janela.
 * A planta tem a porta de entrada embaixo; no mapa de fora o prédio pode estar virado
 * para qualquer lado, então a planta é girada até a porta bater com a entrada lá fora.
 */
export function windowView(scene: Scene, at: GridPos, side: Side, exit: Portal, scenes: Record<string, Scene>): GridPos {
  const out = scenes[exit.targetScene]
  const entrance = out?.portals.find((p) => !p.local && p.targetScene === scene.id)?.at ?? exit.spawn
  let best: [number, number, number, number] | undefined, bd = Infinity
  for (const b of out?.buildings ?? []) {
    const d = Math.hypot(Math.max(b[0] - entrance.x, 0, entrance.x - b[2]), Math.max(b[1] - entrance.y, 0, entrance.y - b[3]))
    if (d < bd) { bd = d; best = b }
  }
  if (!out || !best || bd > 6) return exit.spawn
  const [x0, y0, x1, y1] = best
  const w = x1 - x0 + 1, h = y1 - y0 + 1, cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2
  // para que lado do prédio fica a porta de entrada lá fora
  const gaps = { down: entrance.y - y1, up: y0 - entrance.y, left: x0 - entrance.x, right: entrance.x - x1 }
  const face = (Object.keys(gaps) as (keyof typeof gaps)[]).reduce((a, b) => (gaps[b] > gaps[a] ? b : a))
  // gira um vetor da planta (porta embaixo) para o mapa de fora
  const rot = ([a, b]: [number, number]): [number, number] =>
    face === 'down' ? [a, b] : face === 'up' ? [-a, -b] : face === 'left' ? [-b, a] : [b, -a]
  const [ox, oy] = rot([(at.x + 0.5) / scene.width - 0.5, (at.y + 0.5) / scene.depth - 0.5])
  const normal: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }
  const [nx, ny] = rot(normal[side])
  let X = cx + ox * w, Y = cy + oy * h
  // um pouco para fora da parede, olhando a rua
  if (nx) X = nx > 0 ? x1 + 4 : x0 - 4
  if (ny) Y = ny > 0 ? y1 + 4 : y0 - 4
  // perto da borda do mapa, segura a vista para não mostrar o vazio de fora
  const m = 6
  return { x: Math.max(m, Math.min(out.width - 1 - m, Math.round(X))), y: Math.max(m, Math.min(out.depth - 1 - m, Math.round(Y))) }
}

// ─── Portas trancadas e guardas ──────────────────────────────────────

/** Guarda a até 2 casas da porta "vigia" ela. */
export const GUARD_DOOR_RANGE = 2
/** Mestre é avisado quando um jogador chega a até 3 casas de um guarda. */
export const GUARD_ALERT_RANGE = 3
const cheb = (a: GridPos, b: GridPos) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))

/**
 * A porta deixa passar? 'trancada' (o Mestre trancou), 'vigiada' (tem guarda perto e o Mestre
 * não liberou) ou null (livre). Só vale para jogadores: o Mestre sempre passa.
 */
export function doorStatus(scene: Scene, portal: Portal, tokens: Record<string, Token>, doors: Record<string, DoorState>) {
  const state = doors[portal.doorKey ?? portal.id]
  if (state === 'locked') return { blocked: 'trancada' as const }
  const range = GUARD_DOOR_RANGE * actorScaleOf(scene)
  const guard = Object.values(tokens).find((t) => t.guard && t.sceneId === scene.id && cheb(t.pos, portal.at) <= range)
  if (guard && state !== 'open') return { blocked: 'vigiada' as const, guard }
  return { blocked: null, guard, open: state === 'open' }
}

/** Guardas perto de uma posição (para o aviso ao Mestre). */
export function guardsNear(tokens: Record<string, Token>, scene: Scene | undefined, pos: GridPos) {
  if (!scene) return []
  const range = GUARD_ALERT_RANGE * actorScaleOf(scene)
  return Object.values(tokens).filter((t) => t.guard && t.sceneId === scene.id && cheb(t.pos, pos) <= range)
}

// ─── Áreas ───────────────────────────────────────────────────────────

/** Texto do tamanho de uma área ("raio 6 m", "6 × 4,5 m", "9 m"). */
export function areaSize(a: { shape: string; from: GridPos; to: GridPos }, scene?: Scene) {
  const dx = Math.abs(a.to.x - a.from.x), dy = Math.abs(a.to.y - a.from.y)
  const len = Math.round(Math.hypot(dx, dy) * 2) / 2
  const unit = metersPerCell(scene)
  if (a.shape === 'circle') return `raio ${fmtM(Math.max(0.5, len) * unit)}`
  if (a.shape === 'rect') return `${fmtM((dx + 1) * unit)} × ${fmtM((dy + 1) * unit)}`
  return fmtM(len * unit)
}


/**
 * Sentar: em qualquer casa livre (cadeira desenhada no chão, banco, o próprio chão)
 * ou num móvel (sofá, banco, cama, cadeira marcada como obstáculo). No móvel, o
 * boneco para de pé na casa livre mais perto (até ~1,2 m) e senta "em cima".
 * Paredes, prédios, água e portas não servem. Devolve onde ficar de pé.
 */
export function seatSpot(
  scene: Scene, tokens: Record<string, Token>, tokenId: string, cell: GridPos, doors?: Record<string, DoorState>,
): { stand: GridPos; dir?: Seat['dir'] } | null {
  const me = tokens[tokenId]
  if (!me || !inBounds(cell, scene)) return null
  if (scene.portals.some((p) => samePos(p.at, cell))) return null
  const others = Object.values(tokens).filter((t) => t.id !== tokenId && t.sceneId === scene.id)
  const taken = (p: GridPos) => others.some((t) => samePos(t.pos, p) || (t.seat && samePos(t.seat, p)))
  if (taken(cell)) return null
  const blocked = blockedCells(scene)
  const reach = (p: GridPos) => samePos(me.pos, p) ? 1 : findPath(scene, me.pos, p, tokens, tokenId, doors)?.length ?? 0
  if (!blocked.has(key(cell))) return reach(cell) ? { stand: cell } : null
  if (opaqueGrid(scene)[cell.y * scene.width + cell.x]) return null
  if ((scene.water ?? []).some((w) => samePos(w, cell))) return null
  const portals = new Set(scene.portals.map((p) => key(p.at)))
  const R = Math.max(1, Math.round(1.2 / metersPerCell(scene)))
  let best: { p: GridPos; d: number; len: number } | null = null
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const p = { x: cell.x + dx, y: cell.y + dy }
    if (!inBounds(p, scene) || blocked.has(key(p)) || portals.has(key(p)) || taken(p)) continue
    const d = Math.hypot(dx, dy)
    if (best && d > best.d + 1e-6) continue
    const len = reach(p)
    if (!len) continue
    if (!best || d < best.d - 1e-6 || len < best.len) best = { p, d, len }
  }
  if (!best) return null
  const dx = cell.x - best.p.x, dy = cell.y - best.p.y
  const dir: Seat['dir'] = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
  return { stand: best.p, dir }
}

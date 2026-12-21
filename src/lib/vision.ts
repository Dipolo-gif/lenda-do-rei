import type { DoorState, GridPos, Scene } from '../types'
import { footprint, inBounds, key } from './grid'

// ─── Visão e escuridão ───────────────────────────────────────────────
// Cada jogador só vê as casas que o personagem enxerga:
// - prédios, árvores, rochas, muros e colunas TAPAM a visão (barris e mesas não);
// - de dia (ou dentro de casa) vê longe; à noite, só bem perto
//   ou onde houver luz (lampião, tocha, vela, forja).

const OPAQUE = /^(home_|tavern|blacksmith|church|barracks|tower_|castle|windmill|watermill|lumbermill|tree|trees_|mountain|hills|rock|city_wall|city_gate|city_corner|column|pillar|shelves|fence_stone)/
/** Até onde se vê com luz (casas). */
export const SIGHT = 22
/** À noite, sem luz: só o que está bem perto (casas). */
export const DARK_SIGHT = 2.5
/** Raio iluminado por cada fonte de luz (casas). */
export const LIGHT_RADIUS = 4.5

const opaqueCache = new WeakMap<Scene, Set<string>>()
export function opaqueCells(scene: Scene) {
  let set = opaqueCache.get(scene)
  if (!set) {
    set = new Set<string>()
    for (const p of scene.pieces) {
      if (p.kind === 'model' && OPAQUE.test(p.model)) for (const c of footprint(p)) set.add(key(c))
      if (p.kind === 'blocker') set.add(key(p.at))
    }
    for (const b of scene.blocked ?? []) set.add(key(b))
    opaqueCache.set(scene, set)
  }
  return set
}

const lightCache = new WeakMap<Scene, GridPos[]>()
export function lightSources(scene: Scene) {
  let list = lightCache.get(scene)
  if (!list) {
    list = scene.pieces
      .filter((p) => p.kind === 'lamp' || p.kind === 'torch' || p.kind === 'forge' || (p.kind === 'model' && /candle|torch|lamp/.test(p.model)))
      .map((p) => p.at)
    lightCache.set(scene, list)
  }
  return list
}

/** A linha de `a` até `b` passa por alguma casa que tapa a visão? (as pontas não contam) */
function blockedLine(a: GridPos, b: GridPos, opaque: Set<string>) {
  const dx = b.x - a.x, dy = b.y - a.y
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3)
  for (let i = 1; i < n; i++) {
    const x = Math.round(a.x + (dx * i) / n), y = Math.round(a.y + (dy * i) / n)
    if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue
    if (opaque.has(`${x},${y}`)) return true
  }
  return false
}

/** Casas que um personagem em `from` enxerga. */
export function visibleCells(scene: Scene, from: GridPos, night: boolean, doors: Record<string, DoorState> = {}) {
  const sealed = scene.portals.filter(p => p.local && doors[p.doorKey ?? p.id] === 'locked')
  const base = opaqueCells(scene)
  const opaque = sealed.length ? new Set([...base, ...sealed.map(p => key(p.at))]) : base
  const dark = night && !scene.indoor
  const lights = dark ? lightSources(scene) : []
  const seen = new Set<string>()
  const R = scene.indoor && !scene.art ? Math.max(scene.width, scene.depth) : SIGHT
  for (let y = Math.floor(from.y - R); y <= from.y + R; y++)
    for (let x = Math.floor(from.x - R); x <= from.x + R; x++) {
      const p = { x, y }
      if (!inBounds(p, scene)) continue
      const d = Math.hypot(x - from.x, y - from.y)
      if (d > R) continue
      if (dark && d > DARK_SIGHT && !lights.some((l) => Math.hypot(l.x - x, l.y - y) <= LIGHT_RADIUS)) continue
      if (d > 1.5 && blockedLine(from, p, opaque)) continue
      seen.add(key(p))
    }
  return seen
}


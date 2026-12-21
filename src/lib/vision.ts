import type { DoorState, GridPos, Scene } from '../types'
import { footprint, inBounds, key } from './grid'

// ─── Visão e escuridão ───────────────────────────────────────────────
// Cada jogador só vê as casas que o personagem enxerga:
// - paredes, prédios, árvores grandes, rochas e muros TAPAM a visão
//   (gramado, móveis, barris e mesas não);
// - de dia (ou dentro de casa) vê longe; à noite, só bem perto
//   ou onde houver luz (lampião, tocha, vela, forja).
// Distâncias em "casas de 1,5 m". Mapas desenhados com grade mais fina
// (art.actorScale > 1) multiplicam as distâncias para dar os mesmos metros.

const OPAQUE = /^(home_|tavern|blacksmith|church|barracks|tower_|castle|windmill|watermill|lumbermill|tree|trees_|mountain|hills|rock|city_wall|city_gate|city_corner|column|pillar|shelves|fence_stone)/
/** Até onde se vê com luz (casas de 1,5 m → 33 m). */
export const SIGHT = 22
/** À noite, sem luz: só o que está bem perto (casas de 1,5 m → ~3,8 m). */
export const DARK_SIGHT = 2.5
/** Raio iluminado por cada fonte de luz (casas de 1,5 m → ~6,8 m). */
export const LIGHT_RADIUS = 4.5

/** Grade de "tapa a visão" (1 byte por casa), para a conta ser rápida em mapas grandes. */
const opaqueCache = new WeakMap<Scene, Uint8Array>()
export function opaqueGrid(scene: Scene) {
  let grid = opaqueCache.get(scene)
  if (!grid) {
    grid = new Uint8Array(scene.width * scene.depth)
    const mark = (p: GridPos) => {
      if (inBounds(p, scene)) grid![p.y * scene.width + p.x] = 1
    }
    if (scene.art) {
      // mapa desenhado: só as paredes/prédios marcados no mapa
      for (const c of scene.opaque ?? []) mark(c)
    } else {
      for (const p of scene.pieces) {
        if (p.kind === 'model' && OPAQUE.test(p.model)) footprint(p).forEach(mark)
        if (p.kind === 'blocker') mark(p.at)
      }
      for (const b of scene.blocked ?? []) mark(b)
    }
    opaqueCache.set(scene, grid)
  }
  return grid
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

/** Casas que um personagem em `from` enxerga. */
export function visibleCells(scene: Scene, from: GridPos, night: boolean, doors: Record<string, DoorState> = {}) {
  const W = scene.width
  const base = opaqueGrid(scene)
  // porta interna trancada também tapa a visão
  const sealed = scene.portals.filter((p) => p.local && doors[p.doorKey ?? p.id] === 'locked')
  const opaque = sealed.length ? base.slice() : base
  for (const p of sealed) opaque[p.at.y * W + p.at.x] = 1

  const k = scene.art?.actorScale ?? 1 // casas da grade por casa de 1,5 m
  const dark = night && !scene.indoor
  const lights = dark ? lightSources(scene) : []
  const darkR = DARK_SIGHT * k
  const lightR = LIGHT_RADIUS * k
  const R = scene.indoor && !scene.art ? Math.max(scene.width, scene.depth) : SIGHT * k

  // a linha de `from` até (x,y) passa por alguma casa que tapa a visão? (as pontas não contam)
  // em cima de um telhado: nada tapa a visão (só o alcance e o escuro)
  const roof = !scene.indoor && base[from.y * W + from.x] === 1
  const blockedLine = (x: number, y: number) => {
    if (roof) return false
    const dx = x - from.x, dy = y - from.y
    const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2)
    for (let i = 1; i < n; i++) {
      const cx = Math.round(from.x + (dx * i) / n), cy = Math.round(from.y + (dy * i) / n)
      if ((cx === from.x && cy === from.y) || (cx === x && cy === y)) continue
      if (opaque[cy * W + cx]) return true
    }
    return false
  }

  const seen = new Set<string>()
  const y0 = Math.max(0, Math.floor(from.y - R)), y1 = Math.min(scene.depth - 1, Math.ceil(from.y + R))
  const x0 = Math.max(0, Math.floor(from.x - R)), x1 = Math.min(scene.width - 1, Math.ceil(from.x + R))
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - from.x, y - from.y)
      if (d > R) continue
      if (dark && d > darkR && !lights.some((l) => Math.hypot(l.x - x, l.y - y) <= lightR)) continue
      if (d > 1.5 && blockedLine(x, y)) continue
      seen.add(key({ x, y }))
    }
  return seen
}

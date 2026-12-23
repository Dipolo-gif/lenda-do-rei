import type { GridPos, Scene, Token } from '../types'
import type { MoveCheck } from '../lib/rules'
import type { useGame } from '../store/useGame'

export const T: number
export type Position = GridPos & { moving?: boolean; left?: boolean; dx?: number; dy?: number; stroll?: boolean; dir?: 'down' | 'left' | 'right' | 'up'; seated?: number }
export type Actor = { token: Token; pos: Position; portrait?: HTMLImageElement; sheet?: HTMLImageElement; sitSheet?: HTMLImageElement; fightSheet?: HTMLImageElement; combo?: HTMLImageElement; comboCols?: number; fighting?: boolean }
export type Preview = { id: string; to: GridPos; check: MoveCheck }
export function ambient(token: Token, time: number): { dx: number; dy: number; moving?: boolean; left?: boolean; stroll?: boolean }
export function positionOnPath(path: GridPos[], elapsed: number, speed: number): Position
export function prepare(scene: Scene, image: HTMLImageElement, makeCanvas: (w: number, h: number) => HTMLCanvasElement): {
  layer: HTMLCanvasElement
  margin: number
  lights: { x: number; y: number; kind: string }[]
  waves: GridPos[]
  art: HTMLImageElement | null
}
export function drawWorld(
  ctx: CanvasRenderingContext2D, scene: Scene, cache: ReturnType<typeof prepare>, image: HTMLImageElement,
  state: ReturnType<typeof useGame.getState>, actors: Actor[], time: number, hover?: GridPos, drag?: Preview, reach?: Set<string>, sight?: Set<string>
): void


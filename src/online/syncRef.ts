import type { ChatMessage, Combat, GridPos, Token } from '../types'

/**
 * Ponte entre o jogo e a internet. Quando você está numa mesa online, `sync`
 * existe e cada ação local (mover, rolar, falar…) é enviada por ele.
 * Fora de uma mesa online, é `null` e tudo fica só neste navegador.
 */
export type Sync = {
  /** muda um token; `walk` = caminho a animar; `arrived` = acabou de passar por um portal */
  token: (id: string, patch: Partial<Token> & { walk?: GridPos[]; arrived?: boolean }) => void
  /** tira um token do mapa (Mestre) */
  remove: (id: string) => void
  campaign: (patch: { night?: boolean; combat?: Combat | null }) => void
  message: (m: ChatMessage) => void
  ping: (p: { sceneId: string; x: number; z: number; color: string }) => void
  stop: () => void
}

let current: Sync | null = null
export const getSync = () => current
export const setSync = (s: Sync | null) => {
  current?.stop()
  current = s
}

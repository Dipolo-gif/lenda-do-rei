import { useEffect, useRef } from 'react'
import { guardsNear } from '../lib/rules'
import { playerToken, useGame, visibleTo } from '../store/useGame'

/**
 * Vigias: quando um personagem de jogador chega perto (3 casas) de um guarda,
 * o Mestre recebe um aviso só para ele. O jogador, se enxerga o guarda, sente que está sendo observado.
 */
export function GuardWatch() {
  const tokens = useGame((s) => s.tokens)
  const viewer = useGame((s) => s.viewer)
  const scenes = useGame((s) => s.scenes)
  const near = useRef(new Set<string>())

  useEffect(() => {
    const now = new Set<string>()
    const alerts: string[] = []
    const mine = viewer.kind === 'player' ? playerToken(tokens, viewer.playerId) : null
    for (const t of Object.values(tokens)) {
      if (!t.ownerId) continue
      for (const g of guardsNear(tokens, scenes[t.sceneId], t.pos)) {
        const k = `${t.id}|${g.id}`
        now.add(k)
        if (near.current.has(k)) continue
        if (viewer.kind === 'gm') alerts.push(`🛡️ ${t.name} chegou perto de ${g.name}`)
        else if (mine?.id === t.id && visibleTo(viewer, g)) alerts.push(`👁️ ${g.name} está de olho em você.`)
      }
    }
    near.current = now
    if (!alerts.length) return
    const text = alerts.join(' · ')
    useGame.setState((s) => ({
      toast: text,
      // aviso local (não vai para o chat dos outros)
      messages: viewer.kind === 'gm' ? [...s.messages, { id: 'g' + Date.now(), time: Date.now(), who: 'Mesa', color: '#8a96a3', kind: 'system', text, secret: true }] : s.messages,
    }))
    setTimeout(() => {
      if (useGame.getState().toast === text) useGame.setState({ toast: null })
    }, 3000)
  }, [tokens, viewer, scenes])

  return null
}

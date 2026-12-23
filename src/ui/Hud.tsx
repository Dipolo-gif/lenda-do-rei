import { useEffect } from 'react'
import { FADE_DURATION, useGame } from '../store/useGame'
import { DicePanel, RollBanner } from './DicePanel'
import { AppShell } from './app/AppShell'
import { CombatTracker } from './CombatTracker'
import { DPad } from './DPad'
import { GuardWatch } from './GuardWatch'
import { Handout } from './Handout'
import { PeekWindow } from './PeekWindow'
import { SecretPopup } from './SecretPopup'
import { TokenMenu } from './TokenMenu'
import { Toolbar } from './Toolbar'
import { TopBar } from './TopBar'

/** Toda a interface por cima do mapa. */
export function Hud() {
  const started = useGame((s) => s.started)
  const toast = useGame((s) => s.toast)
  const fade = useGame((s) => s.fade)
  // qualquer aviso some sozinho
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => useGame.setState({ toast: null }), 2400)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <>
      {started ? (
        <>
          <TopBar />
          <Toolbar />
          <DicePanel />
          <RollBanner />
          <TokenMenu />
          <CombatTracker />
          <PeekWindow />
          <GuardWatch />
          <SecretPopup />
          <Handout />
          <DPad />
        </>
      ) : (
        <AppShell />
      )}

      {toast && (
        <div className="panel anim-rise pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 px-4 py-2 text-sm whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Fade da troca de cena (só aparece para quem passou pelo portal) */}
      <div
        className="pointer-events-none absolute inset-0 bg-black"
        style={{ opacity: fade === 'out' ? 1 : 0, transition: `opacity ${FADE_DURATION}ms ease` }}
      />
    </>
  )
}

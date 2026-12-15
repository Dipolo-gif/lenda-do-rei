import { useProgress } from '@react-three/drei'
import { FADE_DURATION, useGame } from '../store/useGame'
import { DicePanel, RollBanner } from './DicePanel'
import { AppShell } from './app/AppShell'
import { TokenMenu } from './TokenMenu'
import { Toolbar } from './Toolbar'
import { TopBar } from './TopBar'

/** Toda a interface por cima do 3D. */
export function Hud() {
  const started = useGame((s) => s.started)
  const toast = useGame((s) => s.toast)
  const fade = useGame((s) => s.fade)
  const { active, progress } = useProgress()

  return (
    <>
      {started ? (
        <>
          <TopBar />
          <Toolbar />
          <DicePanel />
          <RollBanner />
          <TokenMenu />
        </>
      ) : (
        <AppShell />
      )}

      {toast && (
        <div className="panel anim-rise pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 px-4 py-2 text-sm whitespace-nowrap">
          {toast}
        </div>
      )}

      {active && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div className="panel flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="title text-gold-soft">Carregando o mundo</span>
            <span className="h-1.5 w-32 overflow-hidden rounded-full bg-black/40">
              <span className="block h-full rounded-full bg-gold transition-all" style={{ width: `${progress}%` }} />
            </span>
            <span className="w-9 text-right font-mono text-xs text-white/60">{Math.round(progress)}%</span>
          </div>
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

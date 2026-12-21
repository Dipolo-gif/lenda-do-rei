import { Footprints, Swords } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { combatStatus, fmtM, speedOf } from '../lib/rules'
import { playerToken, useGame, useViewSceneId, visibleTo } from '../store/useGame'
import { HpBar, Portrait, shortName } from './common'

/**
 * Barra do combate (aparece para quem está na cena do combate):
 * ordem de iniciativa, vida de cada um, de quem é a vez e quanto ainda pode andar.
 */
export function CombatTracker() {
  const combat = useGame((s) => s.combat)
  const tokens = useGame((s) => s.tokens)
  const viewer = useGame((s) => s.viewer)
  const nextTurn = useGame((s) => s.nextTurn)
  const endCombat = useGame((s) => s.endCombat)
  const sceneId = useViewSceneId()
  const gm = viewer.kind === 'gm'
  const mine = viewer.kind === 'player' ? playerToken(tokens, viewer.playerId) : null

  // avisa quando chega a sua vez
  const lastTurn = useRef('')
  useEffect(() => {
    if (!combat || !mine) return
    const k = `${combat.round}:${combat.turn}`
    if (k !== lastTurn.current && combat.order[combat.turn] === mine.id) {
      useGame.setState({ toast: `⚔️ Sua vez! Você pode andar ${fmtM(speedOf(mine))}.` })
      setTimeout(() => useGame.setState({ toast: null }), 2600)
    }
    lastTurn.current = k
  }, [combat, mine])

  if (!combat || combat.sceneId !== sceneId) return null
  const list = combat.order.map((id) => tokens[id]).filter((t) => t && visibleTo(viewer, t))
  const current = tokens[combat.order[combat.turn]]
  const st = current ? combatStatus(combat, current) : null
  const canPass = gm || (!!current && !!mine && current.id === mine.id)

  return (
    <div className="pointer-events-auto absolute top-[78px] left-1/2 z-20 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col items-center gap-1.5">
      <div className="panel scroll-thin flex max-w-full items-end gap-1 overflow-x-auto p-1.5">
        <div className="flex shrink-0 flex-col items-center justify-center px-1.5 text-[#ff9b8f]">
          <Swords size={18} />
          <span className="text-[10px] font-bold whitespace-nowrap">Rodada {combat.round}</span>
        </div>
        {list.map((t) => {
          const now = t.id === current?.id
          return (
            <div
              key={t.id}
              className={`flex w-[54px] shrink-0 flex-col items-center gap-0.5 rounded-lg p-1 transition ${now ? 'bg-gold/20 ring-1 ring-gold' : 'opacity-75'}`}
              title={`${t.name} · iniciativa ${combat.init[t.id] ?? '?'}`}
            >
              <div className="relative">
                <Portrait token={t} size={now ? 38 : 32} ring={now} />
                <span className="absolute -right-1.5 -bottom-1 rounded bg-black/80 px-1 text-[9px] font-bold text-gold-soft">{combat.init[t.id]}</span>
              </div>
              <span className="w-full truncate text-center text-[10px] font-semibold">{shortName(t)}</span>
              {t.hp && (t.ownerId || gm) && <HpBar hp={t.hp} className="w-full" />}
            </div>
          )
        })}
      </div>
      <div className="panel flex items-center gap-2 px-3 py-1.5 text-xs">
        {current && (!current.hidden || gm) ? (
          <>
            <span>
              Vez de <b className="text-gold-soft">{current.name}</b>
            </span>
            {st && (
              <span className="flex items-center gap-1 text-white/70">
                <Footprints size={13} /> {fmtM(st.left)} de {fmtM(speedOf(current))}
              </span>
            )}
          </>
        ) : (
          <span className="text-white/60">Vez de alguém escondido…</span>
        )}
        {canPass && (
          <button className="btn h-7 min-h-7 px-2.5 text-xs" onClick={nextTurn}>
            {gm ? 'Próximo turno' : 'Terminar minha vez'}
          </button>
        )}
        {gm && (
          <button className="btn h-7 min-h-7 px-2.5 text-xs text-[#ff9b8f]" onClick={endCombat}>
            Encerrar
          </button>
        )}
      </div>
    </div>
  )
}

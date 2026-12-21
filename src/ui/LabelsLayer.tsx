import { useEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { screen2D } from '../lib/labels'
import { useGame, useViewSceneId, visibleTo } from '../store/useGame'
import { gridDistance } from '../lib/grid'
import { areaSize, canControl, doorStatus, fmtM, metersPerCell } from '../lib/rules'
import { conditionMeta, HpBar, shortName } from './common'
import { EyeOff } from 'lucide-react'

/** Camada única de rótulos (nomes dos tokens e placas dos portais). */
export function LabelsLayer() {
  const sceneId = useViewSceneId()
  const scene = useGame((s) => s.scenes[sceneId])
  const viewer = useGame((s) => s.viewer)
  const tokens = useGame(
    useShallow((s) => Object.values(s.tokens).filter((t) => t.sceneId === sceneId && visibleTo(s.viewer, t))),
  )
  const ruler = useGame((s) => s.ruler)
  const combat = useGame((s) => s.combat)
  const doors = useGame((s) => s.doors)
  const setDoor = useGame((s) => s.setDoor)
  const areaDraft = useGame((s) => s.areaDraft)
  const allTokens = useGame((s) => s.tokens)
  const els = useRef(new Map<string, HTMLDivElement>())

  // As duas vistas compartilham os mesmos rótulos, condições e barras de vida.
  useEffect(() => {
    let raf = 0
    const tick = () => {
      els.current.forEach((el, id) => {
        const p = screen2D.get(id)
        el.style.visibility = p ? 'visible' : 'hidden'
        if (p) el.style.transform = 'translate(-50%, -50%) translate(' + p.x + 'px,' + p.y + 'px)'
      })
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  const reg = (id: string) => (el: HTMLDivElement | null) => {
    if (el) els.current.set(id, el)
    else els.current.delete(id)
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {scene.portals.filter((p) => !p.ghost).map((p) => {
        const inside = p.local ? [] : Object.values(allTokens).filter((t) => t.sceneId === p.targetScene && t.ownerId && visibleTo(viewer, t))
        const door = doorStatus(scene, p, allTokens, doors)
        const gm = viewer.kind === 'gm'
        const icon = door.blocked === 'trancada' ? '🔒' : door.blocked === 'vigiada' ? '🛡️' : door.open && door.guard ? '🔓' : ''
        const tip =
          door.blocked === 'trancada' ? 'Trancada' : door.blocked === 'vigiada' ? `Vigiada por ${door.guard!.name}` : door.open ? 'Liberada' : 'Livre'
        return (
          <div key={p.id} ref={reg(`portal:${p.id}`)} className="absolute top-0 left-0" style={{ visibility: 'hidden' }}>
            <div className="flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-gold-soft shadow ring-1 ring-gold/30">
              {icon && <span title={tip}>{icon}</span>}
              <span>{p.local ? '◇' : '➜'} {p.label}</span>
              {inside.map((t) => (
                <span key={t.id} className="inline-block h-2 w-2 rounded-full ring-1 ring-black/40" style={{ background: t.color }} />
              ))}
              {gm && (
                <button
                  className="pointer-events-auto ml-0.5 rounded-full bg-white/10 px-1.5 hover:bg-white/25"
                  title={`${tip} · clique para ${door.blocked ? 'liberar' : 'trancar'}`}
                  onClick={() => setDoor(p.doorKey ?? p.id, door.blocked ? (door.blocked === 'vigiada' ? 'open' : null) : 'locked')}
                >
                  {door.blocked ? 'abrir' : 'trancar'}
                </button>
              )}
            </div>
          </div>
        )
      })}
      {tokens.map((t) => {
        // vida aparece para o grupo (jogadores) e, de NPC, só para o Mestre
        const fighting = !!combat && combat.sceneId === t.sceneId && combat.order.includes(t.id)
        const showHp = fighting && t.hp && (!!t.ownerId || canControl(viewer, t))
        const conds = t.conditions ?? []
        return (
          <div key={t.id} ref={reg(`token:${t.id}`)} className="absolute top-0 left-0" style={{ visibility: 'hidden' }}>
            <div className="flex flex-col items-center gap-0.5">
              {conds.length > 0 && (
                <div className="flex gap-0.5 rounded-full bg-black/60 px-1 py-0.5">
                  {conds.map((c) => {
                    const m = conditionMeta(c)
                    const Icon = m.icon
                    return <Icon key={c} size={11} style={{ color: m.color }} aria-label={m.label} />
                  })}
                </div>
              )}
              <div
                className={`flex items-center gap-1 rounded px-1.5 text-[10px] font-semibold whitespace-nowrap shadow ${
                  t.ownerId ? 'bg-white/90 text-zinc-900' : 'bg-zinc-900/80 text-zinc-100'
                } ${t.hidden ? 'italic opacity-70' : ''}`}
              >
                {t.hidden && <EyeOff size={10} />}
                {shortName(t)}
              </div>
              {showHp && t.hp && <HpBar hp={t.hp} className="h-1 w-12" />}
            </div>
          </div>
        )
      })}
      {areaDraft && areaDraft.sceneId === sceneId && (
        <div ref={reg('area:draft')} className="absolute top-0 left-0" style={{ visibility: 'hidden' }}>
          <div className="panel px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-gold-soft">{areaSize(areaDraft, scene)}</div>
        </div>
      )}
      {ruler && ruler.sceneId === sceneId && (
        <div ref={reg('ruler:end')} className="absolute top-0 left-0" style={{ visibility: 'hidden' }}>
          <div className="panel px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-gold-soft">
            {gridDistance(ruler.from, ruler.to)} casas · {fmtM(gridDistance(ruler.from, ruler.to) * metersPerCell(scene))}
          </div>
        </div>
      )}
    </div>
  )
}


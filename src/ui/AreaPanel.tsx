import { Circle, Square, Trash2, Triangle, X } from 'lucide-react'
import { areaSize } from '../lib/rules'
import { useGame, useViewSceneId } from '../store/useGame'
import type { AreaShape } from '../types'
import { useIsMobile } from './common'

const SHAPES: { id: AreaShape; label: string; icon: React.ReactNode }[] = [
  { id: 'circle', label: 'Círculo', icon: <Circle size={16} /> },
  { id: 'rect', label: 'Quadrado', icon: <Square size={16} /> },
  { id: 'cone', label: 'Cone', icon: <Triangle size={16} className="rotate-90" /> },
  { id: 'line', label: 'Linha', icon: <span className="block h-0.5 w-4 rotate-[-30deg] rounded bg-current" /> },
]
const COLORS = ['#e0533d', '#e8a33a', '#f2d24b', '#4fc38a', '#3d8fe0', '#b07cf0', '#e7e7e7', '#20242c']

/** Ferramenta de áreas (estilo Paint/Owlbear): escolhe a forma e a cor e arrasta no mapa. */
export function AreaPanel() {
  const tool = useGame((s) => s.tool)
  const shape = useGame((s) => s.areaShape)
  const color = useGame((s) => s.areaColor)
  const areas = useGame((s) => s.areas)
  const viewer = useGame((s) => s.viewer)
  const removeArea = useGame((s) => s.removeArea)
  const sceneId = useViewSceneId()
  const scene = useGame((s) => s.scenes[sceneId])
  const mobile = useIsMobile()
  if (tool !== 'area') return null
  const gm = viewer.kind === 'gm'
  const me = gm ? 'gm' : viewer.playerId
  const here = Object.values(areas).filter((a) => a.sceneId === sceneId)

  return (
    <div
      className={`panel anim-rise pointer-events-auto absolute w-60 p-3 ${mobile ? 'bottom-20 left-3' : 'top-1/2 left-[72px] -translate-y-1/2'}`}
    >
      <div className="flex items-center justify-between">
        <span className="title text-sm font-bold text-gold-soft">Áreas</span>
        <button className="icon-btn h-7 w-7" onClick={() => useGame.getState().setTool('move')} aria-label="Fechar">
          <X size={15} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {SHAPES.map((s) => (
          <button
            key={s.id}
            title={s.label}
            aria-pressed={shape === s.id}
            onClick={() => useGame.setState({ areaShape: s.id })}
            className={`flex h-10 flex-col items-center justify-center gap-0.5 rounded-lg text-[9px] ${shape === s.id ? 'bg-gold/20 text-gold-soft ring-1 ring-gold' : 'bg-black/25 text-white/70 hover:bg-white/10'}`}
          >
            {s.icon}
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-1">
        {COLORS.map((c) => (
          <button
            key={c}
            aria-label="Cor"
            onClick={() => useGame.setState({ areaColor: c })}
            className="h-5 w-5 rounded-full ring-1 ring-black/40"
            style={{ background: c, boxShadow: color === c ? '0 0 0 2px #fff' : undefined }}
          />
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-white/45">Arraste no mapa: do centro (ou do ponto de origem) até a borda.</p>
      {here.length > 0 && (
        <div className="mt-2 border-t border-white/10 pt-2">
          <div className="mb-1 flex items-center justify-between text-[11px] text-white/55">
            <span>No mapa ({here.length})</span>
            {gm && (
              <button className="text-[#ff9b8f] hover:underline" onClick={() => here.forEach((a) => removeArea(a.id))}>
                apagar todas
              </button>
            )}
          </div>
          <div className="scroll-thin max-h-36 space-y-1 overflow-y-auto">
            {here.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-lg bg-black/25 px-2 py-1 text-xs">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: a.color }} />
                <span className="flex-1 truncate">
                  {SHAPES.find((s) => s.id === a.shape)?.label} · {areaSize(a, scene)}
                </span>
                {(gm || a.by === me) && (
                  <button className="text-white/50 hover:text-[#ff9b8f]" onClick={() => removeArea(a.id)} aria-label="Apagar área">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}


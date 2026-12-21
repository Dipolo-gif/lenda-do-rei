import { DoorOpen, Eye, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { mountBoard } from '../maps2d/controller'
import atlas from '../maps2d/valdoria.webp'
import { peekFrom } from '../lib/rules'
import { playerToken, useGame } from '../store/useGame'
import type { GridPos } from '../types'

/**
 * Olhar pela janela / porta: dentro de uma casa, perto de uma janela ou da porta de saída,
 * o jogador ganha o botão "Olhar lá fora" e vê o mapa de fora ao vivo, numa janelinha.
 * Se ele se afastar, a janelinha fecha sozinha.
 */
export function PeekWindow() {
  const viewer = useGame((s) => s.viewer)
  const tokens = useGame((s) => s.tokens)
  const scenes = useGame((s) => s.scenes)
  const doors = useGame((s) => s.doors)
  const [open, setOpen] = useState(false)
  const me = viewer.kind === 'player' ? playerToken(tokens, viewer.playerId) : null
  const scene = me ? scenes[me.sceneId] : null
  const peek = me && scene ? peekFrom(scene, me.pos, scenes, doors) : null

  useEffect(() => {
    if (!peek) setOpen(false)
  }, [peek])

  if (!peek) return null
  const label = peek.kind === 'janela' ? 'Olhar pela janela' : 'Olhar pela porta'
  return (
    <>
      {!open && (
        <button
          className="panel anim-rise pointer-events-auto absolute bottom-20 left-1/2 flex -translate-x-1/2 items-center gap-2 px-4 py-2 text-sm text-gold-soft hover:bg-white/5"
          onClick={() => setOpen(true)}
        >
          {peek.kind === 'janela' ? <Eye size={16} /> : <DoorOpen size={16} />} {label}
        </button>
      )}
      {open && (
        <div className="panel anim-pop pointer-events-auto absolute bottom-20 left-1/2 w-[min(640px,92vw)] -translate-x-1/2 overflow-hidden p-0">
          <div className="flex items-center justify-between px-3 py-1.5 text-xs">
            <span className="text-gold-soft">
              {label}
              {peek.kind === 'janela' && <span className="text-white/80"> {peek.where}</span>} · <span className="text-white/60">{scenes[peek.sceneId]?.name}</span>
            </span>
            <button className="icon-btn h-7 w-7" onClick={() => setOpen(false)} aria-label="Parar de olhar">
              <X size={15} />
            </button>
          </div>
          <PeekBoard sceneId={peek.sceneId} center={peek.center} />
        </div>
      )}
    </>
  )
}

function PeekBoard({ sceneId, center }: { sceneId: string; center: GridPos }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const scene = useGame((s) => s.scenes[sceneId])
  useEffect(() => {
    if (!scene) return
    const image = new Image()
    let dispose: (() => void) | undefined
    image.onload = () => {
      dispose = mountBoard(ref.current!, scene, image, { peek: center })
    }
    image.src = atlas
    return () => {
      image.onload = null
      dispose?.()
    }
  }, [scene, center.x, center.y]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="block h-[min(340px,45vh)] w-full" style={{ background: '#191322' }} aria-label="Vista de fora" />
}

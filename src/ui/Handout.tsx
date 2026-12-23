import { X } from 'lucide-react'
import { useEffect } from 'react'
import { useGame } from '../store/useGame'

/** Imagem que o Mestre mostrou (ou que você abriu no chat): grande, no meio da tela. */
export function Handout() {
  const h = useGame((s) => s.handout)
  const close = () => useGame.setState({ handout: null })
  useEffect(() => {
    if (!h) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [h])
  if (!h) return null
  return (
    <div className="pointer-events-auto absolute inset-0 z-[60] flex flex-col items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={close}>
      <div className="anim-pop flex max-h-full max-w-full flex-col items-center" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex w-full items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-white/50">{h.from} mostrou</div>
            <div className="title truncate text-xl font-bold text-gold-soft">{h.title}</div>
          </div>
          <button className="icon-btn h-10 w-10" onClick={close} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <img src={h.image} alt={h.title} className="max-h-[calc(100vh-120px)] max-w-[min(96vw,1100px)] rounded-xl object-contain shadow-2xl ring-1 ring-white/15" />
      </div>
    </div>
  )
}

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { useGame } from '../store/useGame'
import { useIsMobile } from './common'

/**
 * Setas na tela do celular: segurar uma seta = segurar W/A/S/D no teclado
 * (mesmas regras: paredes, combate, subir em casa empurrando a parede).
 */
export function DPad() {
  const mobile = useIsMobile()
  const viewer = useGame((s) => s.viewer)
  const menu = useGame((s) => s.menuTokenId)
  const panel = useGame((s) => s.panel)
  if (!mobile || viewer.kind !== 'player' || menu || panel !== 'none') return null
  const Btn = ({ k, icon, cls }: { k: string; icon: React.ReactNode; cls: string }) => (
    <button
      aria-label={`Andar (${k.toUpperCase()})`}
      className={`absolute flex h-14 w-14 touch-none items-center justify-center rounded-2xl bg-black/45 text-white/85 ring-1 ring-white/15 backdrop-blur select-none active:bg-gold/30 active:text-gold-soft ${cls}`}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
      }}
      onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: k }))}
      onPointerCancel={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: k }))}
      onContextMenu={(e) => e.preventDefault()}
    >
      {icon}
    </button>
  )
  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 z-20 h-[164px] w-[164px]">
      <Btn k="w" icon={<ChevronUp size={30} />} cls="top-0 left-[54px]" />
      <Btn k="a" icon={<ChevronLeft size={30} />} cls="top-[54px] left-0" />
      <Btn k="d" icon={<ChevronRight size={30} />} cls="top-[54px] right-0" />
      <Btn k="s" icon={<ChevronDown size={30} />} cls="bottom-0 left-[54px]" />
    </div>
  )
}

import { Lock } from 'lucide-react'
import { useGame } from '../store/useGame'

/** Quando chega uma mensagem secreta, ela aparece no meio da tela (só para quem recebeu). */
export function SecretPopup() {
  const m = useGame((s) => s.secretPopup)
  if (!m) return null
  const close = () => useGame.setState({ secretPopup: null })
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={close}>
      <div className="panel anim-pop w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 text-xs text-[#c9a7ff]">
          <Lock size={14} /> Mensagem secreta
        </div>
        <h2 className="title mt-1 text-lg font-bold" style={{ color: m.color }}>
          {m.who}
        </h2>
        {m.text && <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-white/90">{m.text}</p>}
        {m.image && <img src={m.image} alt="Imagem enviada" className="mt-3 max-h-[50vh] w-full rounded-lg object-contain" />}
        <button className="btn btn-gold mt-4 h-10 w-full" onClick={close}>
          Fechar
        </button>
      </div>
    </div>
  )
}

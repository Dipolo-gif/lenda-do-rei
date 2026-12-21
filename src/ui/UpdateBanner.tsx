import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

/**
 * Avisa quando sai uma versão nova do site (deploy novo na Vercel).
 * Uma aba aberta antes da atualização continua com o código antigo até recarregar —
 * este aviso evita testar coisa velha sem perceber.
 */
const current = () => document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]')?.src.split('/').pop()

export function UpdateBanner() {
  const [stale, setStale] = useState(false)
  useEffect(() => {
    const mine = current()
    if (!mine || import.meta.env.DEV) return
    const check = async () => {
      try {
        const html = await (await fetch('./?v=' + Date.now(), { cache: 'no-store' })).text()
        const live = html.match(/assets\/(index-[^"']+\.js)/)?.[1]
        if (live && live !== mine) setStale(true)
      } catch {
        /* sem internet: tenta de novo depois */
      }
    }
    const id = window.setInterval(check, 60_000)
    const onFocus = () => void check()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [])
  if (!stale) return null
  return (
    <button
      onClick={() => location.reload()}
      className="panel anim-rise fixed top-3 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 px-4 py-2 text-sm text-gold-soft shadow-lg ring-1 ring-gold/40 hover:bg-white/5"
    >
      <RefreshCw size={15} /> Saiu uma versão nova — clique para atualizar
    </button>
  )
}

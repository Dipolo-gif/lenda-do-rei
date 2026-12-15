import { useEffect, useState } from 'react'
import { ArrowDownToLine, EyeOff, Ghost, Hand, Moon, Skull, Sun, Zap, type LucideIcon } from 'lucide-react'
import type { ConditionId, Token } from '../types'

/** Condições de D&D (as mais usadas na mesa). */
export const CONDITIONS: { id: ConditionId; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'envenenado', label: 'Envenenado', icon: Skull, color: '#7ccf4a' },
  { id: 'atordoado', label: 'Atordoado', icon: Zap, color: '#f2c94c' },
  { id: 'caido', label: 'Caído', icon: ArrowDownToLine, color: '#c9a27a' },
  { id: 'invisivel', label: 'Invisível', icon: EyeOff, color: '#9fb4ff' },
  { id: 'abencoado', label: 'Abençoado', icon: Sun, color: '#ffd76a' },
  { id: 'inconsciente', label: 'Inconsciente', icon: Moon, color: '#8e86b8' },
  { id: 'amedrontado', label: 'Amedrontado', icon: Ghost, color: '#d9d4ea' },
  { id: 'agarrado', label: 'Agarrado', icon: Hand, color: '#e0915a' },
]
export const conditionMeta = (id: ConditionId) => CONDITIONS.find((c) => c.id === id)!

/** Nome sem o prefixo "A · " dos jogadores. */
export const shortName = (t: Token) => t.name.replace(/^[A-Z] · /, '')

/** Retrato redondo: a imagem do standee (recortada no rosto) ou a inicial na cor do token. */
export function Portrait({ token, size = 44, ring = true }: { token: Token; size?: number; ring?: boolean }) {
  const name = shortName(token)
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        background: token.image ? '#2a2433' : `radial-gradient(circle at 35% 30%, ${token.color}, color-mix(in srgb, ${token.color} 45%, #000))`,
        boxShadow: ring ? `0 0 0 2px ${token.color}, 0 0 0 4px rgb(0 0 0 / .35)` : undefined,
      }}
      title={name}
    >
      {token.image ? (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: `url(${token.image})`, backgroundSize: '220%', backgroundPosition: '50% 4%', backgroundRepeat: 'no-repeat' }}
        />
      ) : (
        <span className="title absolute inset-0 flex items-center justify-center font-bold text-white/95" style={{ fontSize: size * 0.42 }}>
          {name.charAt(0)}
        </span>
      )}
    </div>
  )
}

/** Barra de vida (verde → amarelo → vermelho). */
export function HpBar({ hp, className = '' }: { hp: { cur: number; max: number }; className?: string }) {
  const k = Math.max(0, Math.min(1, hp.cur / Math.max(1, hp.max)))
  const color = k > 0.5 ? '#5fcf72' : k > 0.25 ? '#e8b13a' : '#e0503d'
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-black/50 ${className}`}>
      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${k * 100}%`, background: color }} />
    </div>
  )
}

/** Hook simples: tela pequena (celular)? */
export function useIsMobile() {
  const [m, setM] = useState(() => window.innerWidth < 700)
  useEffect(() => {
    const on = () => setM(window.innerWidth < 700)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return m
}

/** Gaveta que sobe de baixo (celular). */
export function Sheet({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title?: string }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="panel anim-rise relative max-h-[78vh] overflow-hidden rounded-b-none border-b-0">
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-white/20" />
        {title && <div className="title px-4 pt-2 text-base font-bold text-gold-soft">{title}</div>}
        <div className="scroll-thin max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

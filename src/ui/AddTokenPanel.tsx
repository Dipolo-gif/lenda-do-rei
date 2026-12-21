import { EyeOff, ImageUp, MapPin, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { CHARACTER_PRESETS } from '../data/characters'
import type { CharacterId } from '../lib/catalog'
import { shrinkImage } from '../lib/images'
import { COLORS, useAccount } from '../store/useAccount'
import { type NewToken, useGame } from '../store/useGame'
import { Sheet } from './common'

/** Bonecos de pixel art prontos (para NPCs rápidos). */
const BONECOS: { id: CharacterId; label: string }[] = [
  { id: 'knight', label: 'Guerreiro' },
  { id: 'mage', label: 'Mago' },
  { id: 'rogue', label: 'Ladino' },
  { id: 'rogue_hooded', label: 'Encapuzado' },
  { id: 'barbarian', label: 'Bárbaro' },
  { id: 'elfa', label: 'Elfa' },
]

type Pick = { key: string; name: string; image?: string; model: CharacterId; color?: string; hp?: number }

/**
 * Mestre: escolhe um personagem (das 4 da mesa, dos seus personagens, um boneco
 * ou uma imagem do computador), ajusta nome/vida e clica no mapa para colocar.
 */
export function AddTokenPanel({ mobile }: { mobile: boolean }) {
  const mine = useAccount((s) => s.characters)
  const startPlacing = useGame((s) => s.startPlacing)
  const close = () => useGame.setState({ panel: 'none' })
  const file = useRef<HTMLInputElement>(null)
  const [pick, setPick] = useState<Pick | null>(null)
  const [name, setName] = useState('')
  const [hp, setHp] = useState(10)
  const [color, setColor] = useState(COLORS[0])
  const [hidden, setHidden] = useState(false)

  const choose = (p: Pick) => {
    setPick(p)
    setName(p.name)
    if (p.hp) setHp(p.hp)
    if (p.color) setColor(p.color)
  }

  const Option = ({ p, children }: { p: Pick; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={() => choose(p)}
      title={p.name}
      aria-pressed={pick?.key === p.key}
      className="flex h-20 flex-col items-center justify-end gap-0.5 overflow-hidden rounded-lg bg-black/25 p-1 text-[10px] text-white/70 transition hover:bg-white/10"
      style={{ boxShadow: pick?.key === p.key ? 'inset 0 0 0 2px #d9b45a' : undefined }}
    >
      {children}
      <span className="w-full truncate text-center">{p.name}</span>
    </button>
  )
  const Img = ({ src }: { src: string }) => (
    <img src={src} alt="" className="min-h-0 flex-1 object-contain" style={{ imageRendering: 'pixelated' }} />
  )

  const body = (
    <div className="flex flex-col gap-3 p-3">
      <section>
        <h3 className="mb-1.5 text-xs font-semibold text-gold-soft">Personagens da mesa</h3>
        <div className="grid grid-cols-4 gap-1.5">
          {CHARACTER_PRESETS.map((p) => (
            <Option key={p.id} p={{ key: 'p:' + p.id, name: p.name, image: p.image, model: 'rogue' }}>
              <Img src={p.image} />
            </Option>
          ))}
        </div>
      </section>

      {mine.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-xs font-semibold text-gold-soft">Seus personagens</h3>
          <div className="grid grid-cols-4 gap-1.5">
            {mine.map((c) => (
              <Option key={c.id} p={{ key: 'c:' + c.id, name: c.name, image: c.image, model: 'knight', color: c.color, hp: c.hpMax }}>
                {c.image ? <Img src={c.image} /> : <span className="title flex flex-1 items-center text-xl font-bold" style={{ color: c.color }}>{c.name.charAt(0)}</span>}
              </Option>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-1.5 text-xs font-semibold text-gold-soft">Bonecos</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {BONECOS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => choose({ key: 'b:' + b.id, name: b.label, model: b.id })}
              aria-pressed={pick?.key === 'b:' + b.id}
              className="h-9 rounded-lg bg-black/25 text-xs text-white/75 transition hover:bg-white/10"
              style={{ boxShadow: pick?.key === 'b:' + b.id ? 'inset 0 0 0 2px #d9b45a' : undefined }}
            >
              {b.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn mt-1.5 h-9 min-h-9 w-full text-xs" onClick={() => file.current?.click()}>
          <ImageUp size={15} /> Imagem do computador
        </button>
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            const image = await shrinkImage(f)
            choose({ key: 'u:' + Date.now(), name: f.name.replace(/\.[^.]+$/, '').slice(0, 24), image, model: 'knight' })
          }}
        />
      </section>

      {pick && (
        <section className="rounded-xl bg-black/25 p-2.5">
          <label className="block text-[11px] font-semibold text-white/60" htmlFor="add-nome">
            Nome no mapa
          </label>
          <input id="add-nome" className="inp mt-1 h-9" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="mt-2 flex items-center gap-2">
            <label className="text-[11px] font-semibold text-white/60" htmlFor="add-vida">
              Vida
            </label>
            <input
              id="add-vida"
              type="number"
              min={1}
              className="inp h-9 w-20 text-center"
              value={hp}
              onChange={(e) => setHp(Math.max(1, Number(e.target.value) || 1))}
            />
            <div className="ml-auto flex gap-1">
              {COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label="Cor"
                  onClick={() => setColor(c)}
                  className="h-5 w-5 rounded-full"
                  style={{ background: c, boxShadow: color === c ? '0 0 0 2px #fff' : undefined }}
                />
              ))}
            </div>
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-white/70">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
            <EyeOff size={13} /> Escondido dos jogadores
          </label>
          <button
            type="button"
            className="btn btn-gold mt-2.5 h-10 w-full"
            disabled={!name.trim()}
            onClick={() => {
              const t: NewToken = { name: name.trim(), color, model: pick.model, image: pick.image, hp, hidden }
              startPlacing(t)
            }}
          >
            <MapPin size={16} /> Colocar no mapa
          </button>
        </section>
      )}
    </div>
  )

  if (mobile)
    return (
      <Sheet onClose={close} title="Adicionar ao mapa">
        {body}
      </Sheet>
    )
  return (
    <div className="panel anim-rise pointer-events-auto absolute top-1/2 left-[72px] w-80 -translate-y-1/2">
      <div className="flex items-center justify-between px-3 pt-3">
        <span className="title text-base font-bold text-gold-soft">Adicionar ao mapa</span>
        <button className="icon-btn h-8 w-8" onClick={close} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      <div className="scroll-thin max-h-[72vh] overflow-y-auto">{body}</div>
    </div>
  )
}

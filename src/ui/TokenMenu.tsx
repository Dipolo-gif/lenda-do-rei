import { CharacterPicker } from './CharacterPicker'
import { Armchair, Box, Crosshair, Eye, EyeOff, Heart, ImageUp, Minus, Plus, Send, Shield, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { shrinkImage } from '../lib/images'
import { screen2D } from '../lib/labels'
import { canControl } from '../lib/rules'
import { facingOf } from '../maps2d/controller'
import { useGame } from '../store/useGame'
import type { Token } from '../types'
import { CONDITIONS, HpBar, Portrait, Sheet, shortName, useIsMobile } from './common'

/**
 * Menu do token: abre ao CLICAR (sem arrastar) num token.
 * Computador: cartão flutuando ao lado do token. Celular: gaveta embaixo.
 * Quem não controla o token vê só nome, vida (se for do grupo) e condições.
 */
export function TokenMenu() {
  const id = useGame((s) => s.menuTokenId)
  const token = useGame((s) => (id ? s.tokens[id] : null))
  const mobile = useIsMobile()
  const close = () => useGame.setState({ menuTokenId: null })
  if (!token) return null
  if (mobile)
    return (
      <Sheet onClose={close}>
        <MenuBody token={token} onClose={close} />
      </Sheet>
    )
  return <Floating token={token} onClose={close} />
}

/** Cartão que acompanha o token na tela (reprojeta a cada frame). */
function Floating({ token, onClose }: { token: Token; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = ref.current
      const point = screen2D.get('token:' + token.id)
      if (el && point) {
        const r = el.parentElement!.getBoundingClientRect()
        const { x, y } = point
        // à direita do token; se não couber, à esquerda. Sempre dentro da tela.
        const w = el.offsetWidth
        const h = el.offsetHeight
        // não cobre o painel de dados quando ele está aberto
        const right = r.width - (useGame.getState().chatOpen ? 350 : 12)
        let left = x + 40
        if (left + w > right) left = x - 40 - w
        const top = Math.min(Math.max(y - h / 2, 70), r.height - h - 12)
        el.style.transform = `translate(${Math.max(12, left)}px, ${top}px)`
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [token.id])
  return (
    <div ref={ref} className="pointer-events-auto absolute top-0 left-0 z-30 w-[290px]" style={{ transform: 'translate(-999px,-999px)' }}>
      <div className="panel anim-pop overflow-hidden">
        <MenuBody token={token} onClose={onClose} />
      </div>
    </div>
  )
}

function MenuBody({ token, onClose }: { token: Token; onClose: () => void }) {
  const viewer = useGame((s) => s.viewer)
  const scenes = useGame((s) => s.scenes)
  const update = useGame((s) => s.updateToken)
  const focusOn = useGame((s) => s.focusOn)
  const sendToScene = useGame((s) => s.sendToScene)
  const edit = canControl(viewer, token)
  const gm = viewer.kind === 'gm'
  const showHp = edit || !!token.ownerId // vida do grupo é pública; de NPC só o Mestre vê
  const file = useRef<HTMLInputElement>(null)
  const [sendTo, setSendTo] = useState('')

  const hp = token.hp ?? { cur: 10, max: 10 }
  const setHp = (cur: number, max = hp.max) => update(token.id, { hp: { cur: Math.max(0, Math.min(max, cur)), max: Math.max(1, max) } })
  const conds = token.conditions ?? []
  const toggle = (c: (typeof CONDITIONS)[number]['id']) =>
    update(token.id, { conditions: conds.includes(c) ? conds.filter((x) => x !== c) : [...conds, c] })

  return (
    <div className="p-3">
      {/* cabeçalho */}
      <div className="flex items-center gap-3">
        <Portrait token={token} size={46} />
        <div className="min-w-0 flex-1">
          <div className="title truncate text-[17px] leading-tight font-bold">{shortName(token)}</div>
          <div className="text-[11px] text-white/45">
            {token.ownerId ? 'Personagem' : 'NPC'} · {scenes[token.sceneId].name}
            {token.hidden && <span className="ml-1 text-[#9fb4ff]">· escondido</span>}
          </div>
        </div>
        <button className="icon-btn h-9 w-9" onClick={onClose} aria-label="Fechar">
          <X size={17} />
        </button>
      </div>

      {/* vida */}
      {showHp && (
        <div className="mt-3 rounded-xl bg-black/25 p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 font-semibold text-white/70">
              <Heart size={13} className="text-blood" /> Vida
            </span>
            <span className="font-mono text-sm font-semibold">
              {hp.cur} <span className="text-white/40">/ {hp.max}</span>
            </span>
          </div>
          <HpBar hp={hp} className="h-2" />
          {edit && (
            <div className="mt-2 flex items-center gap-1">
              {[-5, -1].map((d) => (
                <button key={d} className="btn h-9 min-h-9 flex-1 px-0 text-xs text-[#ff9b8f]" onClick={() => setHp(hp.cur + d)}>
                  {d === -1 ? <Minus size={14} /> : d}
                </button>
              ))}
              <input
                type="number"
                inputMode="numeric"
                value={hp.cur}
                onChange={(e) => setHp(Number(e.target.value) || 0)}
                className="h-9 w-14 rounded-lg bg-black/40 text-center font-mono text-base outline-none focus:ring-1 focus:ring-gold"
                aria-label="Vida atual"
              />
              {[1, 5].map((d) => (
                <button key={d} className="btn h-9 min-h-9 flex-1 px-0 text-xs text-[#9be8a8]" onClick={() => setHp(hp.cur + d)}>
                  {d === 1 ? <Plus size={14} /> : `+${d}`}
                </button>
              ))}
            </div>
          )}
          {edit && (
            <label className="mt-2 flex items-center justify-end gap-2 text-[11px] text-white/45">
              Máximo
              <input
                type="number"
                inputMode="numeric"
                value={hp.max}
                onChange={(e) => setHp(hp.cur, Number(e.target.value) || 1)}
                className="h-7 w-14 rounded-md bg-black/40 text-center font-mono text-sm text-white outline-none focus:ring-1 focus:ring-gold"
              />
            </label>
          )}
        </div>
      )}

      {/* condições */}
      <div className="mt-3">
        <div className="mb-1.5 text-xs font-semibold text-white/70">Condições</div>
        <div className="grid grid-cols-4 gap-1">
          {CONDITIONS.filter((c) => edit || conds.includes(c.id)).map((c) => {
            const on = conds.includes(c.id)
            const Icon = c.icon
            return (
              <button
                key={c.id}
                disabled={!edit}
                onClick={() => toggle(c.id)}
                title={c.label}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] transition ${
                  on ? 'bg-white/12 ring-1' : 'bg-black/20 text-white/45 hover:bg-white/6'
                }`}
                style={on ? { color: c.color, boxShadow: `inset 0 0 0 1px ${c.color}66` } : undefined}
              >
                <Icon size={16} />
                {c.label}
              </button>
            )
          })}
          {!edit && conds.length === 0 && <span className="col-span-4 text-xs text-white/40">Nenhuma</span>}
        </div>
      </div>

      {edit && <CharacterPicker image={token.image} onSelect={image => update(token.id, { image })} />}

      {/* ações */}
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <button className="btn text-xs" onClick={() => focusOn(token.id)}>
          <Crosshair size={15} /> Centralizar
        </button>
        {edit && (
          <button className="btn text-xs" onClick={() => file.current?.click()}>
            <ImageUp size={15} /> Imagem
          </button>
        )}
        {edit && token.image && (
          <button className="btn text-xs" onClick={() => update(token.id, { image: undefined })}>
            <Box size={15} /> Usar boneco
          </button>
        )}
        {edit && (
          <button
            className={`btn text-xs ${token.seat ? 'ring-1 ring-gold/60 text-gold-soft' : ''}`}
            onClick={() => (token.seat ? useGame.getState().stand(token.id) : useGame.getState().sit(token.id, token.pos, facingOf(token.id)))}
            title="Sentar onde está. Dica: dê dois cliques numa cadeira, banco ou sofá para ir até lá e sentar."
          >
            <Armchair size={15} /> {token.seat ? 'Levantar' : 'Sentar'}
          </button>
        )}
        {gm && (
          <button className="btn text-xs" onClick={() => update(token.id, { hidden: !token.hidden })}>
            {token.hidden ? <Eye size={15} /> : <EyeOff size={15} />} {token.hidden ? 'Mostrar' : 'Esconder'}
          </button>
        )}
        {gm && !token.ownerId && (
          <button
            className={`btn text-xs ${token.guard ? 'ring-1 ring-gold/60 text-gold-soft' : ''}`}
            onClick={() => update(token.id, { guard: !token.guard })}
            title="Vigia: bloqueia portas a até 2 casas e avisa você quando alguém chega perto"
          >
            <Shield size={15} /> {token.guard ? 'Vigiando' : 'Vigia'}
          </button>
        )}
        {gm && <RemoveButton id={token.id} />}
      </div>

      {gm && (
        <div className="mt-2 flex gap-1.5">
          <select
            value={sendTo}
            onChange={(e) => setSendTo(e.target.value)}
            className="h-10 min-w-0 flex-1 rounded-lg bg-black/35 px-2 text-xs text-white outline-none focus:ring-1 focus:ring-gold"
            aria-label="Mandar para a cena"
          >
            <option value="">Mandar para…</option>
            {Object.values(scenes)
              .filter((s) => s.id !== token.sceneId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
          <button
            className="btn btn-gold px-3 text-xs disabled:opacity-40"
            disabled={!sendTo}
            onClick={() => {
              sendToScene(token.id, sendTo)
              setSendTo('')
            }}
          >
            <Send size={14} /> Mandar
          </button>
        </div>
      )}

      <input
        ref={file}
        type="file"
        accept="image/png,image/webp,image/jpeg,image/gif"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) update(token.id, { image: await shrinkImage(f) })
        }}
      />
      {edit && <p className="mt-2 text-[10px] leading-snug text-white/35">Imagem: PNG/WebP de corpo inteiro com fundo transparente.</p>}
    </div>
  )
}

/** Mestre: tira o token do mapa (clique duas vezes para confirmar). */
function RemoveButton({ id }: { id: string }) {
  const remove = useGame((s) => s.removeToken)
  const [sure, setSure] = useState(false)
  return (
    <button
      className={`btn text-xs ${sure ? 'text-[#ff9b8f] ring-1 ring-[#ff9b8f]/50' : ''}`}
      onClick={() => (sure ? remove(id) : setSure(true))}
      onBlur={() => setSure(false)}
    >
      <Trash2 size={15} /> {sure ? 'Confirmar' : 'Remover'}
    </button>
  )
}

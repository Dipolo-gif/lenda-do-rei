import { Dices, EyeOff, ImageUp, Lock, Minus, Plus, SendHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { describe } from '../lib/dice'
import { shrinkImage } from '../lib/images'
import { useGame } from '../store/useGame'
import type { ChatMessage } from '../types'
import { Sheet, useIsMobile } from './common'

const DICE = [4, 6, 8, 10, 12, 20, 100]

/** Painel da mesa: histórico (chat + rolagens) e bandeja de dados. */
export function DicePanel() {
  const open = useGame((s) => s.chatOpen)
  const setOpen = useGame((s) => s.setChatOpen)
  const messages = useGame((s) => s.messages)
  const mobile = useIsMobile()
  const [seen, setSeen] = useState(messages.length)
  useEffect(() => {
    if (open) setSeen(messages.length)
  }, [open, messages.length])
  const unread = Math.max(0, messages.length - seen)

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="panel pointer-events-auto absolute right-3 bottom-3 flex h-14 items-center gap-2 px-4 text-gold-soft"
        aria-label="Abrir dados e chat"
      >
        <Dices size={24} />
        <span className="hidden text-sm font-semibold sm:inline">Dados & chat</span>
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blood px-1 text-[11px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
    )

  if (mobile)
    return (
      <Sheet onClose={() => setOpen(false)}>
        <Body mobile onClose={() => setOpen(false)} />
      </Sheet>
    )
  return (
    <div className="panel anim-rise pointer-events-auto absolute top-[70px] right-3 bottom-3 flex w-[330px] flex-col overflow-hidden">
      <Body onClose={() => setOpen(false)} />
    </div>
  )
}

function Body({ onClose, mobile = false }: { onClose: () => void; mobile?: boolean }) {
  const messages = useGame((s) => s.messages)
  const viewer = useGame((s) => s.viewer)
  const roll = useGame((s) => s.roll)
  const say = useGame((s) => s.say)
  const whisper = useGame((s) => s.whisper)
  const tokens = useGame((s) => s.tokens)
  const myId = useGame((s) => s.me)
  const gm = viewer.kind === 'gm'
  // para quem vai a mensagem: todos, ou em segredo (Mestre → um jogador; jogador → Mestre)
  const targets: { id: string; name: string }[] = gm
    ? [...new Map(Object.values(tokens).filter((t) => t.ownerId).map((t) => [t.ownerId!, { id: t.ownerId!, name: t.name }])).values()]
    : [{ id: 'gm', name: 'Mestre' }]
  const [to, setTo] = useState('')
  const [image, setImage] = useState<string | undefined>()
  const file = useRef<HTMLInputElement>(null)
  const target = targets.find((t) => t.id === to)
  const [mod, setMod] = useState(0)
  const [mode, setMode] = useState<'adv' | 'dis' | undefined>()
  const [secret, setSecret] = useState(false)
  const [text, setText] = useState('')
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length])

  const rollDie = (d: number) => {
    const f = `1d${d}${mod ? (mod > 0 ? `+${mod}` : mod) : ''}`
    roll(f, { mode: d === 20 ? mode : undefined, secret })
  }

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${mobile ? 'h-[70vh]' : ''}`}>
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
        <span className="title flex items-center gap-2 text-base font-bold text-gold-soft">
          <Dices size={18} /> Mesa
        </span>
        <button className="icon-btn h-9 w-9" onClick={onClose} aria-label="Fechar">
          <X size={17} />
        </button>
      </div>

      {/* histórico */}
      <div ref={list} className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {messages
          .filter((m) => m.kind !== 'whisper' || gm || m.to === myId || m.from === myId || (viewer.kind === 'player' && m.to === viewer.playerId))
          .map((m) => (
          <Message key={m.id} m={m} gm={gm} />
        ))}
      </div>

      {/* bandeja de dados */}
      <div className="border-t border-white/8 bg-black/20 p-3">
        <div className="grid grid-cols-7 gap-1">
          {DICE.map((d) => (
            <button
              key={d}
              onClick={() => rollDie(d)}
              className={`flex h-11 flex-col items-center justify-center rounded-lg text-[13px] font-bold transition active:scale-95 ${
                d === 20 ? 'bg-gold/20 text-gold-soft ring-1 ring-gold/40 hover:bg-gold/30' : 'bg-white/6 hover:bg-white/12'
              }`}
            >
              d{d}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <div className="flex items-center rounded-lg bg-black/30">
            <button className="icon-btn h-9 w-9" onClick={() => setMod(mod - 1)} aria-label="Diminuir bônus">
              <Minus size={14} />
            </button>
            <span className="w-9 text-center font-mono text-sm font-semibold" title="Bônus somado ao dado">
              {mod >= 0 ? `+${mod}` : mod}
            </span>
            <button className="icon-btn h-9 w-9" onClick={() => setMod(mod + 1)} aria-label="Aumentar bônus">
              <Plus size={14} />
            </button>
          </div>
          <Toggle on={mode === 'adv'} onClick={() => setMode(mode === 'adv' ? undefined : 'adv')} title="Vantagem no d20">
            Vant.
          </Toggle>
          <Toggle on={mode === 'dis'} onClick={() => setMode(mode === 'dis' ? undefined : 'dis')} title="Desvantagem no d20">
            Desv.
          </Toggle>
          {gm && (
            <Toggle on={secret} onClick={() => setSecret(!secret)} title="Rolagem secreta (só o Mestre vê)">
              <EyeOff size={14} />
            </Toggle>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Lock size={13} className={target ? 'text-[#c9a7ff]' : 'text-white/30'} />
          <select
            value={to}
            onChange={(e) => {
              setTo(e.target.value)
              setImage(undefined)
            }}
            className="h-8 min-w-0 flex-1 rounded-lg bg-black/35 px-2 text-xs text-white outline-none focus:ring-1 focus:ring-gold"
            aria-label="Para quem"
          >
            <option value="">Para: todos da mesa</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                Em segredo para: {t.name}
              </option>
            ))}
          </select>
          {target && gm && (
            <button type="button" className={`icon-btn h-8 w-8 ${image ? 'text-gold-soft' : ''}`} title="Anexar imagem (carta, mapa, pista)" onClick={() => file.current?.click()}>
              <ImageUp size={15} />
            </button>
          )}
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) setImage(await shrinkImage(f))
            }}
          />
        </div>
        {image && (
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/60">
            <img src={image} alt="" className="h-10 w-10 rounded object-cover" /> imagem anexada
            <button type="button" className="text-[#ff9b8f]" onClick={() => setImage(undefined)}>
              tirar
            </button>
          </div>
        )}
        <form
          className="mt-2 flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (target) {
              if (!text.trim() && !image) return
              whisper(text.trim(), target, image)
              setImage(undefined)
            }
            // fórmula pura ("2d6+3") também rola, sem precisar de /r
            else if (/^\s*\d*d\d+([+-]\d*d?\d+)*\s*$/i.test(text)) roll(text, { secret })
            else say(text)
            setText('')
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={target ? `Mensagem secreta para ${target.name}` : 'Mensagem ou 2d6+3'}
            className="h-11 min-w-0 flex-1 rounded-lg bg-black/35 px-3 text-base outline-none placeholder:text-white/30 focus:ring-1 focus:ring-gold sm:text-sm"
          />
          <button className="btn btn-gold h-11 w-11 px-0" aria-label="Enviar">
            <SendHorizontal size={17} />
          </button>
        </form>
      </div>
    </div>
  )
}

function Toggle({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex h-9 flex-1 items-center justify-center rounded-lg text-xs font-semibold transition ${
        on ? 'bg-gold/25 text-gold-soft ring-1 ring-gold/50' : 'bg-white/6 text-white/60 hover:bg-white/10'
      }`}
    >
      {children}
    </button>
  )
}

function Message({ m, gm }: { m: ChatMessage; gm: boolean }) {
  const time = new Date(m.time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (m.kind === 'system')
    return <div className="rounded-lg bg-gold/8 px-3 py-1.5 text-center text-[12px] text-gold-soft/80 italic">{m.text}</div>
  if (m.kind === 'whisper')
    return (
      <div className="anim-rise">
        <div className="mb-0.5 flex items-baseline gap-2 px-1">
          <span className="text-[13px] font-semibold" style={{ color: m.color }}>
            {m.who}
          </span>
          <span className="flex items-center gap-1 text-[10px] text-[#c9a7ff]">
            <Lock size={10} /> em segredo para {m.toName}
          </span>
          <span className="text-[10px] text-white/30">{time}</span>
        </div>
        <div className="rounded-xl bg-[#7a5ad1]/15 px-3 py-2 text-sm text-white/85 ring-1 ring-[#7a5ad1]/40">
          {m.text}
          {m.image && <ChatImage m={m} />}
        </div>
      </div>
    )
  if (m.secret && !gm)
    return (
      <div className="flex items-center gap-2 px-1 text-[12px] text-white/40 italic">
        <EyeOff size={13} /> O Mestre rolou em segredo.
      </div>
    )
  return (
    <div className="anim-rise">
      <div className="mb-0.5 flex items-baseline gap-2 px-1">
        <span className="text-[13px] font-semibold" style={{ color: m.color }}>
          {m.who}
        </span>
        <span className="text-[10px] text-white/30">{time}</span>
        {m.secret && (
          <span className="flex items-center gap-1 text-[10px] text-[#9fb4ff]">
            <EyeOff size={11} /> secreta
          </span>
        )}
      </div>
      {m.roll ? (
        <div
          className={`flex items-center gap-3 rounded-xl px-3 py-2 ring-1 ${
            m.roll.crit === 'hit' ? 'bg-gold/15 ring-gold/50' : m.roll.crit === 'miss' ? 'bg-blood/15 ring-blood/50' : 'bg-white/5 ring-white/10'
          }`}
        >
          <span
            className={`title min-w-10 text-center text-2xl font-bold ${
              m.roll.crit === 'hit' ? 'text-gold-soft' : m.roll.crit === 'miss' ? 'text-[#ff8b7d]' : 'text-white'
            }`}
          >
            {m.roll.total}
          </span>
          <span className="min-w-0 text-[12px] leading-snug text-white/60">
            <span className="block font-semibold text-white/85">
              {m.roll.formula}
              {m.roll.mode === 'adv' ? ' · vantagem' : m.roll.mode === 'dis' ? ' · desvantagem' : ''}
            </span>
            {describe(m.roll)}
            {m.roll.crit === 'hit' && <span className="ml-1 font-bold text-gold-soft">· CRÍTICO!</span>}
            {m.roll.crit === 'miss' && <span className="ml-1 font-bold text-[#ff8b7d]">· falha crítica</span>}
          </span>
        </div>
      ) : (
        <div className="rounded-xl bg-white/5 px-3 py-2 text-sm text-white/85">
          {m.show && <span className="mb-0.5 block text-[10px] font-semibold tracking-wide text-gold-soft uppercase">mostrou para todos</span>}
          {m.text}
          {m.image && <ChatImage m={m} />}
        </div>
      )}
    </div>
  )
}

/** Resultado grande no topo da tela por ~2 s (para todo mundo ver a rolagem). */
export function RollBanner() {
  const last = useGame((s) => s.lastRoll)
  const viewer = useGame((s) => s.viewer)
  const msg = useGame((s) => s.messages.find((m) => m.id === last?.id))
  const [shown, setShown] = useState<string | null>(null)
  const [spin, setSpin] = useState(0)
  const [settled, setSettled] = useState(true)

  useEffect(() => {
    if (!last) return
    if (msg?.secret && viewer.kind !== 'gm') return
    setShown(last.id)
    setSettled(false)
    // "gira" alguns números antes de mostrar o resultado
    let n = 0
    const max = Math.max(...last.roll.parts.map((p) => p.die), 6)
    const it = setInterval(() => {
      setSpin(1 + Math.floor(Math.random() * max))
      if (++n > 8) {
        clearInterval(it)
        setSettled(true)
      }
    }, 45)
    const t = setTimeout(() => setShown(null), 2300)
    return () => {
      clearInterval(it)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.id])

  if (!last || shown !== last.id) return null
  const crit = last.roll.crit
  return (
    <div className="pointer-events-none absolute top-[96px] left-1/2 z-20 -translate-x-1/2 lg:top-[78px]">
      <div
        className={`panel anim-pop flex items-center gap-4 px-5 py-3 ${crit === 'hit' ? 'ring-2 ring-gold' : crit === 'miss' ? 'ring-2 ring-blood' : ''}`}
      >
        <Dices size={30} className={settled ? 'text-gold-soft' : 'animate-spin text-white/60'} />
        <div>
          <div className="text-[12px] text-white/60">
            <span className="font-semibold" style={{ color: last.color }}>
              {last.who}
            </span>{' '}
            rolou {last.roll.formula}
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`title text-4xl font-bold ${crit === 'hit' ? 'text-gold-soft' : crit === 'miss' ? 'text-[#ff8b7d]' : ''}`}>
              {settled ? last.roll.total : spin}
            </span>
            {settled && crit === 'hit' && <span className="title text-sm font-bold text-gold-soft">CRÍTICO!</span>}
            {settled && crit === 'miss' && <span className="title text-sm font-bold text-[#ff8b7d]">falha crítica</span>}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Imagem no chat: clicar abre grande (a mesma janela de quando o Mestre mostra). */
function ChatImage({ m }: { m: ChatMessage }) {
  return (
    <button
      className="mt-2 block"
      title="Ver grande"
      onClick={() => useGame.setState({ handout: { id: m.id, image: m.image!, title: m.text, from: m.who } })}
    >
      <img src={m.image} alt="Imagem anexada" className="max-h-40 rounded-lg ring-1 ring-white/10 transition hover:ring-gold/60" />
    </button>
  )
}

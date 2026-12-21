import { Check, ChevronDown, Copy, Crown, LogOut, Play, Plus, Swords, Trash2, UserCog, UserPlus, Users, X } from 'lucide-react'
import { useState } from 'react'
import { COVERS, type Campaign, type Character, authError, useAccount } from '../../store/useAccount'
import { MembersSheet } from './MembersSheet'
import { ONLINE, SEPARATE_TAB, openSeparateTab } from '../../online/firebase'
import { CharacterEditor } from './CharacterEditor'

/** Painel inicial (depois do login): Campanhas e Personagens. */
export function Home({ onPlay }: { onPlay: (c: Campaign) => void }) {
  const profile = useAccount((s) => s.profile)!
  const [tab, setTab] = useState<'campanhas' | 'personagens'>('campanhas')

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-10 sm:px-6">
      {/* cabeçalho */}
      <header className="flex items-center gap-3">
        <span className="title text-2xl font-bold text-gold-soft">Cuthullus</span>
        <span className="hidden text-xs text-white/40 sm:inline">mesa virtual</span>
        <div className="flex-1" />
        <ProfileMenu />
      </header>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-white/50">Olá, {profile.name.split(' ')[0]}</div>
          <h1 className="title text-3xl font-bold">{tab === 'campanhas' ? 'Suas campanhas' : 'Seus personagens'}</h1>
        </div>
        <div className="flex rounded-xl bg-black/30 p-1 ring-1 ring-white/8" role="tablist">
          {(['campanhas', 'personagens'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold capitalize transition ${
                tab === t ? 'bg-gold/20 text-gold-soft ring-1 ring-gold/40' : 'text-white/60 hover:text-white'
              }`}
            >
              {t === 'campanhas' ? <Users size={16} /> : <Swords size={16} />} {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">{tab === 'campanhas' ? <Campaigns onPlay={onPlay} /> : <Characters />}</div>
    </div>
  )
}

function ProfileMenu() {
  const profile = useAccount((s) => s.profile)!
  const logout = useAccount((s) => s.logout)
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button className="panel flex items-center gap-2 py-1.5 pr-2.5 pl-1.5" onClick={() => setOpen(!open)}>
        <span
          className="title flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white"
          style={{ background: profile.color }}
        >
          {profile.name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{profile.name}</span>
        <ChevronDown size={15} className="text-white/50" />
      </button>
      {open && (
        <div className="panel anim-rise absolute top-full right-0 z-20 mt-2 w-56 p-2">
          <div className="truncate px-2 pt-1 pb-2 text-xs text-white/45">{profile.email}</div>
          {SEPARATE_TAB && <div className="mx-2 mb-2 rounded-md bg-gold/10 px-2 py-1 text-[11px] text-gold-soft">Aba separada: esta conta só vale nesta aba</div>}
          {ONLINE && (
            <button
              onClick={() => { setOpen(false); openSeparateTab() }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/5"
              title="Abre uma aba nova onde você entra com outra conta, sem sair desta"
            >
              <UserPlus size={15} /> Outra conta (nova aba)
            </button>
          )}
          <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-white/5">
            <LogOut size={15} /> Sair
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Campanhas ───────────────────────────────────────────────────────

function Campaigns({ onPlay }: { onPlay: (c: Campaign) => void }) {
  const campaigns = useAccount((s) => s.campaigns)
  const join = useAccount((s) => s.joinCampaign)
  const [creating, setCreating] = useState(false)
  const [code, setCode] = useState('')
  const [codeErr, setCodeErr] = useState(false)

  const sorted = [...campaigns].sort((a, b) => (b.lastPlayed ?? b.createdAt) - (a.lastPlayed ?? a.createdAt))

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button className="btn btn-gold h-11" onClick={() => setCreating(true)}>
          <Plus size={17} /> Nova campanha
        </button>
        <form
          className="flex flex-1 gap-2 sm:max-w-sm"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              const c = await join(code)
              if (!c) return setCodeErr(true)
              setCode('')
              onPlay(c)
            } catch (err) {
              window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(err) }))
            }
          }}
        >
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase())
              setCodeErr(false)
            }}
            placeholder="Código da mesa (ex.: PEDR-7K2Q)"
            className={`inp font-mono tracking-wider ${codeErr ? 'ring-1 ring-blood' : ''}`}
            aria-label="Código da mesa"
          />
          <button className="btn h-11 shrink-0" disabled={!code}>
            Entrar
          </button>
        </form>
      </div>
      {codeErr && <p className="mt-1 text-xs text-[#ff9b8f]">Código inválido. Formato: 4 letras, hífen e 4 caracteres.</p>}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((c) => (
          <CampaignCard key={c.id} c={c} onPlay={() => onPlay(c)} />
        ))}
        {sorted.length === 0 && (
          <div className="panel col-span-full p-8 text-center text-white/50">Nenhuma campanha ainda. Crie uma ou entre com um código.</div>
        )}
      </div>

      {creating && <NewCampaign onClose={() => setCreating(false)} onCreated={onPlay} />}
    </>
  )
}

function ago(t?: number) {
  if (!t) return 'Ainda não jogada'
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 2) return 'Jogada agora'
  if (m < 60) return `Jogada há ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `Jogada há ${h} h`
  return `Jogada há ${Math.round(h / 24)} dia${h >= 48 ? 's' : ''}`
}

function CampaignCard({ c, onPlay }: { c: Campaign; onPlay: () => void }) {
  const characters = useAccount((s) => s.characters)
  const del = useAccount((s) => s.deleteCampaign)
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [membersOpen, setMembersOpen] = useState(false)
  const char = characters.find((x) => x.id === c.characterId)
  const gm = c.role === 'gm'
  const leaves = !!c.members && !c.owner // online e não foi quem criou: só sai da campanha

  return (
    <div className="panel group flex flex-col overflow-hidden">
      <div className="relative h-28 p-4" style={{ background: COVERS[c.cover % COVERS.length] }}>
        <span
          className={`absolute top-3 right-3 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
            gm ? 'bg-[#b07cf0]/25 text-[#e0ccff]' : 'bg-black/35 text-white/80'
          }`}
        >
          {gm ? <Crown size={12} /> : <Swords size={12} />} {gm ? 'Mestre' : 'Jogador'}
        </span>
        <div className="title absolute right-4 bottom-3 left-4 text-xl leading-tight font-bold drop-shadow">{c.name}</div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="line-clamp-2 min-h-10 text-sm text-white/60">{c.description || 'Sem descrição.'}</p>
        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            className="flex items-center gap-1.5 rounded-md bg-black/30 px-2 py-1 font-mono tracking-wider text-gold-soft hover:bg-black/45"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(c.code)
                setCopied(true)
                setTimeout(() => setCopied(false), 1400)
              } catch {
                /* o código continua visível para copiar à mão */
              }
            }}
            title="Copiar código de convite"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />} {c.code}
          </button>
          <span className="text-white/40">{ago(c.lastPlayed)}</span>
        </div>
        {!gm && (
          <div className="flex items-center gap-2 text-xs text-white/55">
            {char ? (
              <>
                <MiniPortrait ch={char} /> Jogando com <b className="text-white/85">{char.name}</b>
              </>
            ) : (
              'Escolha um personagem ao entrar'
            )}
          </div>
        )}
        <div className="mt-auto flex gap-2">
          <button className="btn btn-gold h-11 flex-1" onClick={onPlay}>
            <Play size={16} /> {gm ? 'Abrir mesa' : 'Jogar'}
          </button>
          {gm && c.members && (
            <button className="btn h-11 w-11 px-0 text-white/70" onClick={() => setMembersOpen(true)} title="Membros e mestres" aria-label="Membros e mestres">
              <UserCog size={17} />
            </button>
          )}
          <button
            className={`btn h-11 w-11 px-0 ${confirm ? 'bg-blood/30 text-white' : 'text-white/50'}`}
            onClick={() => {
              if (confirm) del(c.id)
              else {
                setConfirm(true)
                setTimeout(() => setConfirm(false), 2500)
              }
            }}
            title={confirm ? (leaves ? 'Clique de novo para sair' : 'Clique de novo para apagar') : leaves ? 'Sair da campanha' : 'Apagar campanha'}
            aria-label={leaves ? 'Sair da campanha' : 'Apagar campanha'}
          >
            {leaves ? <LogOut size={16} /> : <Trash2 size={16} />}
          </button>
        </div>
      </div>
      {membersOpen && <MembersSheet campaign={c} onClose={() => setMembersOpen(false)} />}
    </div>
  )
}

function NewCampaign({ onClose, onCreated }: { onClose: () => void; onCreated: (c: Campaign) => void }) {
  const create = useAccount((s) => s.createCampaign)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onClick={onClose}>
      <form
        className="panel anim-rise w-full max-w-md rounded-b-none p-5 sm:rounded-b-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          setBusy(true)
          try {
            const c = await create(name, desc)
            onClose()
            onCreated(c)
          } catch (err) {
            setBusy(false)
            window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(err) }))
          }
        }}
      >
        <div className="flex items-center justify-between">
          <span className="title text-lg font-bold text-gold-soft">Nova campanha</span>
          <button type="button" className="icon-btn h-9 w-9" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <label className="mt-3 block text-xs font-semibold text-white/60">
          Nome
          <input className="inp mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: A Queda de Cuthullus" autoFocus />
        </label>
        <label className="mt-3 block text-xs font-semibold text-white/60">
          Descrição (opcional)
          <textarea
            className="inp mt-1 h-auto resize-none py-2"
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Do que se trata a aventura"
          />
        </label>
        <p className="mt-2 text-[11px] text-white/40">Você será o Mestre. Um código de convite é criado para os jogadores entrarem.</p>
        <button className="btn btn-gold mt-4 h-11 w-full" disabled={!name.trim() || busy}>
          {busy ? 'Criando…' : 'Criar e abrir a mesa'}
        </button>
      </form>
    </div>
  )
}

// ─── Personagens ─────────────────────────────────────────────────────

function Characters() {
  const characters = useAccount((s) => s.characters)
  const [editing, setEditing] = useState<Character | 'new' | null>(null)
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <button
          onClick={() => setEditing('new')}
          className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-gold/35 text-gold-soft/80 transition hover:border-gold/70 hover:bg-gold/5"
        >
          <Plus size={28} />
          <span className="text-sm font-semibold">Novo personagem</span>
        </button>
        {characters.map((ch) => (
          <CharacterCard key={ch.id} ch={ch} onClick={() => setEditing(ch)} />
        ))}
      </div>
      {characters.length === 0 && (
        <p className="mt-4 text-sm text-white/45">
          Crie seu primeiro personagem com uma imagem de corpo inteiro (fundo transparente). Ele vira o standee no mapa.
        </p>
      )}
      {editing && <CharacterEditor initial={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function CharacterCard({ ch, onClick, selected }: { ch: Character; onClick: () => void; selected?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`panel group flex min-h-64 flex-col overflow-hidden text-left transition hover:-translate-y-0.5 ${
        selected ? 'ring-2 ring-gold' : 'hover:ring-1 hover:ring-gold/40'
      }`}
    >
      <div
        className="relative flex h-44 items-end justify-center"
        style={{ background: `radial-gradient(circle at 50% 92%, ${ch.color}66, transparent 62%), linear-gradient(180deg,#221d2b,#15121b)` }}
      >
        {ch.image ? (
          <img src={ch.image} alt="" className="h-[92%] object-contain drop-shadow-[0_6px_10px_rgb(0_0_0/.5)]" />
        ) : (
          <span className="title mb-6 text-6xl font-bold" style={{ color: ch.color }}>
            {ch.name.charAt(0)}
          </span>
        )}
        {selected && (
          <span className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-gold text-ink">
            <Check size={16} />
          </span>
        )}
      </div>
      <div className="p-3">
        <div className="title truncate text-base font-bold">{ch.name}</div>
        <div className="truncate text-xs text-white/50">
          {ch.klass || 'Aventureiro'} · nível {ch.level}
        </div>
        <div className="mt-2 flex gap-3 text-xs text-white/70">
          <span>
            <b className="text-[#9be8a8]">{ch.hpMax}</b> PV
          </span>
          <span>
            <b className="text-gold-soft">{ch.ac}</b> CA
          </span>
        </div>
      </div>
    </button>
  )
}

export function MiniPortrait({ ch, size = 24 }: { ch: Character; size?: number }) {
  return (
    <span
      className="relative inline-block shrink-0 overflow-hidden rounded-full"
      style={{ width: size, height: size, background: ch.color, boxShadow: `0 0 0 1.5px ${ch.color}` }}
    >
      {ch.image ? (
        <span
          className="absolute inset-0"
          style={{ backgroundImage: `url(${ch.image})`, backgroundSize: '220%', backgroundPosition: '50% 4%', backgroundRepeat: 'no-repeat', backgroundColor: '#2a2433' }}
        />
      ) : (
        <span className="title absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white">{ch.name.charAt(0)}</span>
      )}
    </span>
  )
}

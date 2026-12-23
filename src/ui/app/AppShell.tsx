import { ArrowLeft, Plus, Swords } from 'lucide-react'
import { useEffect, useState } from 'react'
import { connectGame } from '../../online/gameSync'
import { ONLINE } from '../../online/firebase'
import { type Campaign, type Character, authError, onlyCharacters, useAccount } from '../../store/useAccount'
import { useGame } from '../../store/useGame'
import { MESA_ASSETS, isMesa, mesaTemplate } from '../Library'
import { CharacterEditor } from './CharacterEditor'
import { CharacterCard, Home } from './Home'
import { Login } from './Login'

/**
 * Tudo que vem ANTES da mesa: login → campanhas/personagens → escolher personagem.
 * O mapa fica desfocado ao fundo.
 */
export function AppShell() {
  const profile = useAccount((s) => s.profile)
  const touch = useAccount((s) => s.touchCampaign)
  const enter = useGame((s) => s.enter)
  const [picking, setPicking] = useState<Campaign | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const ready = useAccount((s) => s.ready)

  // avisos vindos de outras partes (navegador cheio, confirmações)
  useEffect(() => {
    const show = (msg: string) => {
      setNotice(msg)
      setTimeout(() => setNotice(null), 3200)
    }
    const full = () => show('O navegador ficou sem espaço para salvar. Use imagens menores ou apague personagens antigos.')
    const aviso = (e: Event) => show((e as CustomEvent<string>).detail)
    window.addEventListener('vtt-armazenamento-cheio', full)
    window.addEventListener('vtt-aviso', aviso)
    return () => {
      window.removeEventListener('vtt-armazenamento-cheio', full)
      window.removeEventListener('vtt-aviso', aviso)
    }
  }, [])

  const play = (c: Campaign) => {
    if (c.role === 'gm') void openTable(c, profile!, undefined, touch, enter)
    else setPicking(c)
  }

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 overflow-y-auto bg-[radial-gradient(ellipse_at_top,rgb(28_22_38/.82),rgb(13_11_17/.95))] backdrop-blur-[3px]">
      {!ready ? (
        <div className="flex min-h-full items-center justify-center text-sm text-white/50">Conectando…</div>
      ) : !profile ? <Login /> : picking ? <PickCharacter campaign={picking} onBack={() => setPicking(null)} /> : <Home onPlay={play} />}
      {notice && (
        <div className="panel anim-rise fixed bottom-4 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 px-4 py-2.5 text-sm">{notice}</div>
      )}
    </div>
  )
}

/**
 * Abre a mesa: no modo online, primeiro conecta e baixa o estado da campanha
 * (tokens, chat, dia/noite); depois entra como Mestre ou com o personagem escolhido.
 */
async function openTable(
  c: Campaign,
  profile: { id: string; name: string },
  ch: Character | undefined,
  touch: (id: string) => void,
  enter: ReturnType<typeof useGame.getState>['enter'],
) {
  try {
    if (ONLINE) {
      window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: 'Conectando à mesa…' }))
      await connectGame(c.id, ch ? 'player' : 'gm')
    }
    touch(c.id)
    enter({
      campaign: c,
      role: ch ? 'player' : 'gm',
      user: { id: profile.id, name: profile.name },
      character: ch && { id: ch.id, name: ch.name, color: ch.color, image: ch.image, hpMax: ch.hpMax },
    })
  } catch (e) {
    window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(e) }))
  }
}

/** "Com quem você vai jogar?" — escolhe (ou cria) o personagem para a campanha. */
function PickCharacter({ campaign, onBack }: { campaign: Campaign; onBack: () => void }) {
  const profile = useAccount((s) => s.profile)!
  const all = useAccount((s) => s.characters)
  const characters = onlyCharacters(all)
  const setChar = useAccount((s) => s.setCampaignCharacter)
  const touch = useAccount((s) => s.touchCampaign)
  const enter = useGame((s) => s.enter)
  const [sel, setSel] = useState<string | undefined>(campaign.characterId ?? characters[0]?.id)
  const [creating, setCreating] = useState(false)
  const mesa = MESA_ASSETS.filter((c) => c.kind === 'character')
  const chosen = characters.find((c) => c.id === sel) ?? mesa.find((c) => c.id === sel)
  const save = useAccount((s) => s.saveCharacter)

  const [going, setGoing] = useState(false)
  const go = async () => {
    if (!chosen || going) return
    setGoing(true)
    // personagem pronto da mesa: primeiro vira uma cópia sua (cada jogador tem o seu)
    let ch = chosen
    if (isMesa(chosen.id)) {
      try {
        const id = await save(mesaTemplate(chosen))
        ch = { ...chosen, id }
        setSel(id)
      } catch (e) {
        setGoing(false)
        window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(e) }))
        return
      }
    }
    void setChar(campaign.id, ch.id).catch(() => {})
    await openTable(campaign, profile, ch, touch, enter)
    setGoing(false)
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-28 sm:px-6">
      <button className="btn h-10" onClick={onBack}>
        <ArrowLeft size={16} /> Campanhas
      </button>
      <div className="mt-5">
        <div className="text-sm text-white/50">{campaign.name}</div>
        <h1 className="title text-3xl font-bold">Com quem você vai jogar?</h1>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <button
          onClick={() => setCreating(true)}
          className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-gold/35 text-gold-soft/80 transition hover:border-gold/70 hover:bg-gold/5"
        >
          <Plus size={28} />
          <span className="text-sm font-semibold">Criar personagem</span>
        </button>
        {characters.map((ch) => (
          <CharacterCard key={ch.id} ch={ch} selected={ch.id === sel} onClick={() => setSel(ch.id)} />
        ))}
      </div>

      <h2 className="title mt-8 text-lg font-bold text-gold-soft">Personagens da mesa</h2>
      <p className="text-xs text-white/45">Prontos, com animação de andar, sentar e lutar. Escolher um cria uma cópia sua.</p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {mesa.map((ch) => (
          <CharacterCard key={ch.id} ch={ch} selected={ch.id === sel} onClick={() => setSel(ch.id)} />
        ))}
      </div>

      {/* barra fixa embaixo com o botão de entrar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-white/8 bg-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <span className="min-w-0 flex-1 truncate text-sm text-white/60">
            {chosen ? (
              <>
                Entrar como <b className="text-white">{chosen.name}</b>
              </>
            ) : (
              'Crie ou escolha um personagem'
            )}
          </span>
          <button className="btn btn-gold h-12 px-6 text-base disabled:opacity-40" disabled={!chosen || going} onClick={go}>
            <Swords size={18} /> {going ? 'Entrando…' : 'Entrar na mesa'}
          </button>
        </div>
      </div>

      {creating && <CharacterEditor onClose={() => setCreating(false)} onSaved={(id) => setSel(id)} />}
    </div>
  )
}

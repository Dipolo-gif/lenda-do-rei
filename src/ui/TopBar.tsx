import { ChevronDown, CircleHelp, Crown, LogOut, MapPin, UserRound } from 'lucide-react'
import { useState } from 'react'
import { playerToken, useGame, useViewSceneId, whoAmI } from '../store/useGame'
import { useShallow } from 'zustand/react/shallow'
import type { Token } from '../types'
import { ONLINE } from '../online/firebase'
import { HpBar, Portrait, shortName } from './common'

/** Barra do grupo (retratos + vida) à esquerda; nome da cena no centro; "quem sou eu" à direita. */
export function TopBar() {
  return (
    <>
      <PartyBar />
      <SceneTitle />
      <Me />
    </>
  )
}

/** Tokens de jogadores (o seu primeiro). */
function useParty(): Token[] {
  const viewer = useGame((s) => s.viewer)
  const list = useGame(useShallow((s) => Object.values(s.tokens).filter((t) => t.ownerId && !t.prop)))
  const mine = viewer.kind === 'player' ? viewer.playerId : ''
  return [...list].sort((a, b) => Number(b.ownerId === mine) - Number(a.ownerId === mine))
}

function PartyBar() {
  const party = useParty()
  const viewer = useGame((s) => s.viewer)
  const combat = useGame((s) => s.combat)
  const focusOn = useGame((s) => s.focusOn)
  const scenes = useGame((s) => s.scenes)
  const sceneId = useViewSceneId()
  const [hint, setHint] = useState<string | null>(null)

  return (
    <div className="panel scroll-thin pointer-events-auto absolute top-3 left-3 z-10 flex max-w-[calc(100vw-96px)] items-start gap-1 overflow-x-auto p-1.5">
      {party.map((t) => {
        const here = t.sceneId === sceneId
        const me = viewer.kind === 'player' && viewer.playerId === t.ownerId
        return (
          <button
            key={t.id}
            onClick={() => {
              if (here || viewer.kind === 'gm') focusOn(t.id)
              else {
                setHint(`${shortName(t)} está em: ${scenes[t.sceneId].name}`)
                setTimeout(() => setHint(null), 2000)
              }
            }}
            className={`group flex w-[58px] shrink-0 flex-col items-center gap-1 rounded-xl p-1 transition hover:bg-white/5 ${here ? '' : 'opacity-60'}`}
            title={`${shortName(t)}${here ? '' : ` — em ${scenes[t.sceneId].name}`}`}
          >
            <div className="relative">
              <Portrait token={t} size={42} />
              {!here && (
                <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink ring-1 ring-gold/40">
                  <MapPin size={11} className="text-gold-soft" />
                </span>
              )}
              {me && <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded bg-gold px-1 text-[9px] font-bold text-ink">VOCÊ</span>}
            </div>
            <span className="w-full truncate text-center text-[11px] font-semibold text-white/85">{shortName(t)}</span>
            {t.hp && combat && <HpBar hp={t.hp} className="w-full" />}
          </button>
        )
      })}
      {hint && <div className="panel anim-rise fixed top-[100px] left-3 z-20 px-3 py-2 text-xs whitespace-nowrap">{hint}</div>}
    </div>
  )
}

function SceneTitle() {
  const sceneId = useViewSceneId()
  const scene = useGame((s) => s.scenes[sceneId])
  const night = useGame((s) => s.night)
  return (
    <div className="pointer-events-none absolute top-3 left-1/2 hidden -translate-x-1/2 lg:block">
      <div className="panel flex flex-col items-center px-5 py-1.5">
        <span className="title text-[15px] font-bold text-gold-soft">{scene.name}</span>
        <span className="text-[10px] tracking-wider text-white/45 uppercase">
          {scene.indoor ? 'Interior' : night ? 'Noite' : 'Dia'}
        </span>
      </div>
    </div>
  )
}

/** Quem está jogando nesta tela. O menu permite trocar (para testar) ou voltar à tela inicial. */
function Me() {
  const viewer = useGame((s) => s.viewer)
  const tokens = useGame((s) => s.tokens)
  const setViewer = useGame((s) => s.setViewer)
  const [open, setOpen] = useState(false)
  const me = whoAmI({ viewer, tokens })
  const myToken = viewer.kind === 'player' ? playerToken(tokens, viewer.playerId) : null
  const party = useParty()
  const campaign = useGame((s) => s.campaign)
  const leave = useGame((s) => s.leave)

  return (
    <div className="pointer-events-auto absolute top-3 right-3 z-40">
      <button className="panel flex items-center gap-2 py-1.5 pr-2.5 pl-1.5" onClick={() => setOpen(!open)}>
        {myToken ? (
          <Portrait token={myToken} size={30} ring={false} />
        ) : (
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#b07cf0]/25 text-[#d3b6ff]">
            <Crown size={16} />
          </span>
        )}
        <span className="hidden text-left sm:block">
          <span className="block text-[13px] leading-tight font-semibold">{me.name}</span>
          <span className="block text-[10px] leading-tight text-white/45">{viewer.kind === 'gm' ? 'Mestre da mesa' : 'Jogador'}</span>
        </span>
        <ChevronDown size={15} className="text-white/50" />
      </button>
      {open && (
        <div className="panel anim-rise absolute top-full right-0 mt-2 w-60 p-2">
          {campaign && (
            <div className="border-b border-white/8 px-2 pt-1 pb-2">
              <div className="title truncate text-sm font-bold text-gold-soft">{campaign.name}</div>
              <div className="font-mono text-[11px] tracking-wider text-white/45">Convite: {campaign.code}</div>
            </div>
          )}
          {!ONLINE && <div className="px-2 pt-2 pb-2 text-[11px] text-white/45">Ver como (teste sem internet)</div>}
          {!ONLINE && party.map((t) => {
            const on = viewer.kind === 'player' && viewer.playerId === t.ownerId
            return (
              <button
                key={t.id}
                onClick={() => {
                  setViewer({ kind: 'player', playerId: t.ownerId! })
                  setOpen(false)
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/5 ${on ? 'bg-gold/15' : ''}`}
              >
                <Portrait token={t} size={26} ring={false} /> {shortName(t)}
              </button>
            )
          })}
          {!ONLINE && (
          <button
            onClick={() => {
              setViewer({ kind: 'gm' })
              setOpen(false)
            }}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/5 ${viewer.kind === 'gm' ? 'bg-gold/15' : ''}`}
          >
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#b07cf0]/25 text-[#d3b6ff]">
              <Crown size={14} />
            </span>
            Mestre
          </button>
          )}
          <div className="my-1.5 h-px bg-white/10" />
          {viewer.kind === 'player' && (
            <button
              onClick={() => {
                useGame.setState({ panel: 'add' })
                setOpen(false)
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-white/70 hover:bg-white/5"
            >
              <UserRound size={15} /> Trocar personagem
            </button>
          )}
          <button
            onClick={() => {
              useGame.setState({ panel: 'help' })
              setOpen(false)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-white/70 hover:bg-white/5"
          >
            <CircleHelp size={15} /> Como jogar
          </button>
          <button
            onClick={leave}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-white/70 hover:bg-white/5"
          >
            <LogOut size={15} /> Sair para as campanhas
          </button>
        </div>
      )}
    </div>
  )
}

import {
  CircleHelp,
  Crosshair,
  Gauge,
  Map as MapIcon,
  Moon,
  MousePointer2,
  RotateCcw,
  RotateCw,
  Ruler,
  Sparkles,
  Sun,
  UserPlus,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import { useGame, type Tool } from '../store/useGame'
import { AddTokenPanel } from './AddTokenPanel'
import { Portrait, Sheet, useIsMobile } from './common'

/**
 * Barra de ferramentas (estilo Owlbear): vertical à esquerda no computador,
 * horizontal embaixo no celular. Atalhos: V mover, R régua, P pingar, Q/E girar, WASD andar (2D).
 */
export function Toolbar() {
  const tool = useGame((s) => s.tool)
  const setTool = useGame((s) => s.setTool)
  const map2D = useGame((s) => s.map2D)
  const rotate = useGame((s) => s.rotate)
  const viewer = useGame((s) => s.viewer)
  const night = useGame((s) => s.night)
  const toggleNight = useGame((s) => s.toggleNight)
  const hiQuality = useGame((s) => s.hiQuality)
  const toggleQuality = useGame((s) => s.toggleQuality)
  const panel = useGame((s) => s.panel)
  const setPanel = useGame((s) => s.setPanel)
  const mobile = useIsMobile()
  const gm = viewer.kind === 'gm'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      const k = e.key.toLowerCase()
      if (!map2D && k === 'q') rotate(-1)
      if (!map2D && k === 'e') rotate(1)
      const map: Record<string, Tool> = { v: 'move', r: 'ruler', p: 'ping' }
      if (map[k]) setTool(map[k])
      if (k === 'escape') {
        useGame.setState({ menuTokenId: null, panel: 'none', ruler: null, placing: null })
        setTool('move')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rotate, setTool, map2D])

  const T = ({ id, icon, tip }: { id: Tool; icon: React.ReactNode; tip: string }) => (
    <button className="icon-btn tip" data-on={tool === id} data-tip={tip} aria-label={tip} onClick={() => setTool(id)}>
      {icon}
    </button>
  )
  const B = ({ on, icon, tip, onClick }: { on?: boolean; icon: React.ReactNode; tip: string; onClick: () => void }) => (
    <button className="icon-btn tip" data-on={!!on} data-tip={tip} aria-label={tip} onClick={onClick}>
      {icon}
    </button>
  )
  const Sep = () => <div className={mobile ? 'mx-0.5 h-6 w-px bg-white/10' : 'my-1 h-px w-6 bg-white/10'} />

  return (
    <>
      <div
        className={`panel pointer-events-auto absolute flex gap-0.5 p-1 ${
          mobile ? 'bottom-3 left-3 flex-row items-center' : 'top-1/2 left-3 -translate-y-1/2 flex-col items-center'
        }`}
      >
        <T id="move" icon={<MousePointer2 size={20} />} tip="Mover (V)" />
        <T id="ruler" icon={<Ruler size={20} />} tip="Régua (R)" />
        <T id="ping" icon={<Crosshair size={20} />} tip="Pingar no mapa (P)" />
        <Sep />
        <B icon={<strong className="text-xs">{map2D ? '3D' : '2D'}</strong>}
          tip={map2D ? 'Ver em 3D' : 'Ver em 2D'}
          onClick={() => useGame.setState({ map2D: !map2D, menuTokenId: null, ruler: null })} />
        {!map2D && !mobile && <B icon={<RotateCcw size={19} />} tip="Girar (Q)" onClick={() => rotate(-1)} />}
        {!map2D && <B icon={<RotateCw size={19} />} tip="Girar (E)" onClick={() => rotate(1)} />}
        {gm && (
          <>
            <Sep />
            <B on={panel === 'add'} icon={<UserPlus size={19} />} tip="Adicionar personagem" onClick={() => setPanel('add')} />
            <B on={panel === 'scenes'} icon={<MapIcon size={20} />} tip="Cenas" onClick={() => setPanel('scenes')} />
            <B on={night} icon={night ? <Moon size={19} /> : <Sun size={19} />} tip={night ? 'Virar dia' : 'Virar noite'} onClick={toggleNight} />
          </>
        )}
        {!mobile && (
          <>
            <Sep />
            <B
              icon={hiQuality ? <Sparkles size={19} /> : <Gauge size={19} />}
              tip={hiQuality ? 'Gráficos: alto (clique p/ leve)' : 'Gráficos: leve (clique p/ alto)'}
              onClick={toggleQuality}
            />
            <B on={panel === 'help'} icon={<CircleHelp size={19} />} tip="Ajuda" onClick={() => setPanel('help')} />
          </>
        )}
      </div>
      {panel === 'scenes' && gm && <ScenesPanel mobile={mobile} />}
      {panel === 'add' && gm && <AddTokenPanel mobile={mobile} />}
      {panel === 'help' && <HelpPanel mobile={mobile} />}
      <ToolHint />
    </>
  )
}

/** Aviso discreto de qual ferramenta está ativa (some no modo mover). */
function ToolHint() {
  const tool = useGame((s) => s.tool)
  const placing = useGame((s) => s.placing)
  if (placing)
    return (
      <div className="panel anim-rise pointer-events-auto absolute top-[92px] left-1/2 flex -translate-x-1/2 items-center gap-2 px-3 py-1.5 text-xs text-gold-soft lg:top-[70px]">
        Clique no mapa onde quer colocar <b>{placing.name}</b>
        <button className="text-white/60 underline" onClick={() => useGame.setState({ placing: null })}>
          cancelar (Esc)
        </button>
      </div>
    )
  if (tool === 'move') return null
  const text = tool === 'ruler' ? 'Régua: arraste no mapa para medir' : 'Pingar: clique no mapa para chamar atenção'
  return (
    <div className="panel anim-rise pointer-events-none absolute top-[92px] left-1/2 -translate-x-1/2 px-3 py-1.5 text-xs text-gold-soft lg:top-[70px]">
      {text} · <span className="text-white/50">Esc para sair</span>
    </div>
  )
}

/** Cenas (só o Mestre): quem está em cada uma. Cena vazia nunca é desenhada. */
function ScenesPanel({ mobile }: { mobile: boolean }) {
  const scenes = useGame((s) => s.scenes)
  const tokens = useGame((s) => s.tokens)
  const gmSceneId = useGame((s) => s.gmSceneId)
  const setGmScene = useGame((s) => s.setGmScene)
  const close = () => useGame.setState({ panel: 'none' })

  const list = (
    <div className="flex flex-col gap-1 p-2">
      {Object.values(scenes).map((sc) => {
        const here = Object.values(tokens).filter((t) => t.sceneId === sc.id)
        const players = here.filter((t) => t.ownerId)
        const active = sc.id === gmSceneId
        return (
          <button
            key={sc.id}
            onClick={() => {
              setGmScene(sc.id)
              if (mobile) close()
            }}
            className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
              active ? 'bg-gold/15 ring-1 ring-gold/40' : 'hover:bg-white/5'
            }`}
          >
            <span className="min-w-0">
              <span className={`block truncate text-sm font-semibold ${players.length ? '' : 'text-white/55'}`}>{sc.name}</span>
              <span className="block text-[11px] text-white/40">
                {sc.indoor ? 'Interior' : 'Exterior'} · {here.length - players.length} NPC
              </span>
            </span>
            <span className="flex shrink-0 -space-x-1.5">
              {players.map((t) => (
                <Portrait key={t.id} token={t} size={22} ring={false} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )

  if (mobile)
    return (
      <Sheet onClose={close} title="Cenas">
        {list}
      </Sheet>
    )
  return (
    <div className="panel anim-rise pointer-events-auto absolute top-1/2 left-[72px] w-72 -translate-y-1/2">
      <div className="flex items-center justify-between px-3 pt-3">
        <span className="title text-base font-bold text-gold-soft">Cenas</span>
        <button className="icon-btn h-8 w-8" onClick={close} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      <div className="scroll-thin max-h-[60vh] overflow-y-auto">{list}</div>
      <div className="px-4 pb-3 text-[11px] leading-snug text-white/40">
        Cena sem ninguém não é desenhada para os jogadores. Você só desenha a cena aberta.
      </div>
    </div>
  )
}

function HelpPanel({ mobile }: { mobile: boolean }) {
  const close = () => useGame.setState({ panel: 'none' })
  const rows: [string, string][] = [
    ['W A S D / setas', 'anda com o seu personagem (Mestre: com o token selecionado)'],
    ['Arrastar seu token', 'mostra o caminho; soltar faz ele andar'],
    ['Adicionar personagem', 'Mestre: escolha e clique no mapa para colocar'],
    ['Clicar num token', 'abre o menu (vida, condições…)'],
    ['Arrastar no vazio', 'move o mapa'],
    ['Roda do mouse / pinça', 'zoom'],
    ['2D / 3D', 'alternar a vista sem sair da cena'],
    ['Q / E', 'girar a câmera 90° no modo 3D'],
    ['Portal', 'solte o token sobre o anel dourado'],
    ['V / R / P', 'mover / régua / pingar'],
    ['/r 1d20+5 no chat', 'rola dados'],
    ['Esc', 'fecha menus'],
  ]
  const body = (
    <div className="grid gap-1.5 p-4 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-3">
          <span className="w-40 shrink-0 font-semibold text-gold-soft">{k}</span>
          <span className="text-white/70">{v}</span>
        </div>
      ))}
    </div>
  )
  if (mobile)
    return (
      <Sheet onClose={close} title="Como jogar">
        {body}
      </Sheet>
    )
  return (
    <div className="panel anim-rise pointer-events-auto absolute top-1/2 left-[72px] w-[420px] -translate-y-1/2">
      <div className="flex items-center justify-between px-4 pt-3">
        <span className="title text-base font-bold text-gold-soft">Como jogar</span>
        <button className="icon-btn h-8 w-8" onClick={close} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>
      {body}
    </div>
  )
}

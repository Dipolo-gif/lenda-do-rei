import {
  CircleHelp,
  Crosshair,
  Eye,
  EyeOff,
  Gauge,
  Map as MapIcon,
  Moon,
  MousePointer2,
  Ruler,
  Shapes,
  Sparkles,
  Sun,
  Swords,
  Images,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import { useGame, type Tool } from '../store/useGame'
import { Library } from './Library'
import { AreaPanel } from './AreaPanel'
import { Portrait, Sheet, useIsMobile } from './common'

/**
 * Barra de ferramentas (estilo Owlbear): vertical à esquerda no computador,
 * horizontal embaixo no celular. Atalhos: V mover, R régua, P pingar, WASD andar.
 */
export function Toolbar() {
  const tool = useGame((s) => s.tool)
  const setTool = useGame((s) => s.setTool)
  const viewer = useGame((s) => s.viewer)
  const night = useGame((s) => s.night)
  const toggleNight = useGame((s) => s.toggleNight)
  const hiQuality = useGame((s) => s.hiQuality)
  const toggleQuality = useGame((s) => s.toggleQuality)
  const panel = useGame((s) => s.panel)
  const combat = useGame((s) => s.combat)
  const fog = useGame((s) => s.fog)
  const toggleFog = useGame((s) => s.toggleFog)
  const startCombat = useGame((s) => s.startCombat)
  const endCombat = useGame((s) => s.endCombat)
  const setPanel = useGame((s) => s.setPanel)
  const mobile = useIsMobile()
  const gm = viewer.kind === 'gm'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return
      const k = e.key.toLowerCase()
      const map: Record<string, Tool> = { v: 'move', r: 'ruler', p: 'ping' }
      if (map[k] && useGame.getState().viewer.kind === 'gm') setTool(map[k])
      if (k === 'escape') {
        useGame.setState({ menuTokenId: null, panel: 'none', ruler: null, placing: null })
        setTool('move')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setTool])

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
      {/* jogador: tela limpa (andar, dados/chat, ficha). As ferramentas ficam com o Mestre. */}
      {gm && (
      <div
        className={`panel pointer-events-auto absolute flex gap-0.5 p-1 ${
          mobile ? 'scroll-thin bottom-3 left-3 max-w-[calc(100vw-96px)] flex-row items-center overflow-x-auto' : 'top-1/2 left-3 -translate-y-1/2 flex-col items-center'
        }`}
      >
        <T id="move" icon={<MousePointer2 size={20} />} tip="Mover (V)" />
        <T id="ruler" icon={<Ruler size={20} />} tip="Régua (R)" />
        <T id="ping" icon={<Crosshair size={20} />} tip="Pingar no mapa (P)" />
        <T id="area" icon={<Shapes size={20} />} tip="Áreas (círculo, quadrado, cone, linha)" />
        {gm && (
          <>
            <Sep />
            <B on={panel === 'add'} icon={<Images size={19} />} tip="Acervo: personagens, objetos e imagens" onClick={() => setPanel('add')} />
            <B
              on={!!combat}
              icon={<Swords size={19} />}
              tip={combat ? 'Encerrar combate' : 'Declarar combate (todos desta cena)'}
              onClick={() => (combat ? endCombat() : startCombat())}
            />
            <B on={panel === 'scenes'} icon={<MapIcon size={20} />} tip="Cenas" onClick={() => setPanel('scenes')} />
            <B on={night} icon={night ? <Moon size={19} /> : <Sun size={19} />} tip={night ? 'Virar dia' : 'Virar noite'} onClick={toggleNight} />
            <B
              on={fog}
              icon={fog ? <EyeOff size={19} /> : <Eye size={19} />}
              tip={fog ? 'Visão dos jogadores: limitada (clique para mostrar tudo)' : 'Visão dos jogadores: tudo (clique para limitar)'}
              onClick={toggleFog}
            />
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
      )}
      {panel === 'scenes' && gm && <ScenesPanel mobile={mobile} />}
      {panel === 'add' && <Library mode="table" onClose={() => useGame.setState({ panel: 'none' })} />}
      <AreaPanel />
      {panel === 'help' && <HelpPanel mobile={mobile} gm={gm} />}
      <ToolHint />
    </>
  )
}

/** Aviso discreto de qual ferramenta está ativa (some no modo mover). */
function ToolHint() {
  const tool = useGame((s) => s.tool)
  const placing = useGame((s) => s.placing)
  if (placing?.length)
    return (
      <div className="panel anim-rise pointer-events-auto absolute top-[92px] left-1/2 flex -translate-x-1/2 items-center gap-2 px-3 py-1.5 text-xs text-gold-soft lg:top-[70px]">
        Clique no mapa onde quer colocar <b>{placing.length === 1 ? placing[0].name : `${placing.length} itens`}</b>
        <button className="text-white/60 underline" onClick={() => useGame.setState({ placing: null })}>
          cancelar (Esc)
        </button>
      </div>
    )
  if (tool === 'move') return null
  const text =
    tool === 'ruler' ? 'Régua: arraste no mapa para medir' : tool === 'area' ? 'Áreas: arraste no mapa para desenhar' : 'Pingar: clique no mapa para chamar atenção'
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

function HelpPanel({ mobile, gm }: { mobile: boolean; gm: boolean }) {
  const close = () => useGame.setState({ panel: 'none' })
  const rows: [string, string][] = [
    ['W A S D / setas', 'anda com o seu personagem (Mestre: com o token selecionado). No celular: as setas na tela'],
    ['Dois cliques num lugar', 'o personagem vai até lá e senta (cadeira, banco, sofá…); andar levanta'],
    ['Subir nas casas', 'arraste para cima de uma casa/prédio (ou segure WASD contra a parede); em combate, subir custa o dobro'],
    ['Arrastar seu token', 'mostra o caminho; soltar faz ele andar'],
    ['Acervo (imagens)', 'Mestre: arraste um personagem/objeto para o mapa; Imagens: “Mostrar” abre na tela dos jogadores'],
    ['Menu do token', 'Mestre: esconder, travar, duplicar, tamanho, dono, trocar imagem, apagar'],
    ['Combate (espadas)', 'Mestre declara: turnos por iniciativa, cada um anda até 9 m na sua vez'],
    ['Janela / porta', 'dentro de casa, chegue perto para espiar o lado de fora'],
    ['Visão (olho)', 'Mestre liga/desliga: cada jogador só vê o que o personagem enxerga'],
    ['Portas', 'Mestre tranca/abre no nome da porta; vigias bloqueiam portas perto deles'],
    ['Clicar num token', 'abre o menu (vida, condições…)'],
    ['Arrastar no vazio', 'move o mapa'],
    ['Roda do mouse / pinça', 'zoom'],
    ['Portal', 'solte o token sobre o anel dourado'],
    ['V / R / P', 'mover / régua / pingar'],
    ['Áreas (formas)', 'círculo, quadrado, cone ou linha: arraste no mapa; todos veem'],
    ['/r 1d20+5 no chat', 'rola dados'],
    ['Esc', 'fecha menus'],
  ]
  const gmOnly = ['Acervo (imagens)', 'Menu do token', 'Combate (espadas)', 'Visão (olho)', 'Portas', 'V / R / P', 'Áreas (formas)']
  const body = (
    <div className="grid gap-1.5 p-4 text-sm">
      {rows.filter(([k]) => gm || !gmOnly.includes(k)).map(([k, v]) => (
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
    <div className={`panel anim-rise pointer-events-auto absolute top-1/2 w-[420px] -translate-y-1/2 ${gm ? 'left-[72px]' : 'left-3'}`}>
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

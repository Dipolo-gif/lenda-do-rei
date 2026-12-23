import {
  Check,
  ChevronRight,
  Eye,
  FolderInput,
  FolderPlus,
  Maximize2,
  MapPin,
  Minimize2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { MESA_CHARACTERS, mesaImage } from '../data/characters'
import { nameFromFile, shrinkImage } from '../lib/images'
import { cellAtClient } from '../maps2d/controller'
import { COLORS, type AssetKind, type Character, kindOf, useAccount } from '../store/useAccount'
import { type NewToken, useGame } from '../store/useGame'
import { CharacterEditor, KIND_ICON, confirmDelete } from './app/CharacterEditor'
import { useIsMobile } from './common'

const TABS: { id: AssetKind; label: string }[] = [
  { id: 'character', label: 'Personagens' },
  { id: 'prop', label: 'Objetos' },
  { id: 'image', label: 'Imagens' },
]

/** Item do acervo → token para colocar no mapa. */
export function tokenFromAsset(a: Character): NewToken {
  const prop = kindOf(a) !== 'character'
  return {
    name: a.name,
    color: a.color,
    model: 'knight',
    ...(a.image ? { image: a.image } : {}),
    hp: a.hpMax || 10,
    ...(prop ? { prop: true } : {}),
    size: a.size ?? (prop ? 0.6 : 1),
  }
}

/** Pasta fixa com os personagens prontos da mesa (com animação de andar, sentar e lutar). */
export const MESA_FOLDER = '__mesa'
export const MESA_ASSETS: Character[] = [
  { id: MESA_FOLDER, name: 'Personagens da mesa', klass: '', level: 1, hpMax: 1, ac: 10, color: '#d9b45a', notes: '', kind: 'folder', tab: 'character' },
  ...MESA_CHARACTERS.map((m) => ({
    id: `mesa:${m.id}`,
    name: m.name,
    klass: m.klass,
    level: 1,
    hpMax: m.hpMax,
    ac: m.ac,
    color: m.color,
    notes: '',
    image: mesaImage(m.id),
    kind: 'character' as const,
    folder: MESA_FOLDER,
    size: m.size,
  })),
]
export const isMesa = (id: string) => id === MESA_FOLDER || id.startsWith('mesa:')
/** Personagem pronto → rascunho para salvar uma cópia no seu acervo. */
export const mesaTemplate = (c: Character) => {
  const { id: _id, folder: _f, ...rest } = c
  void _id
  void _f
  return rest
}

const notify = (msg: string) => {
  if (useGame.getState().started) useGame.setState({ toast: msg })
  else window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: msg }))
}

/**
 * Acervo (como o do Owlbear): tudo que é seu, separado em Personagens, Objetos e
 * Imagens, com pastas, busca e "Adicionar". Uma conta guarda todos os seus personagens.
 *
 * - `page`: tela cheia na página inicial (organizar).
 * - `table`: dentro da mesa. Mestre arrasta um card para o mapa (ou seleciona e
 *   clica em "Colocar no mapa"); Imagens ele mostra para os jogadores.
 *   Jogador escolhe com qual personagem joga.
 */
export function Library({ mode, onClose }: { mode: 'page' | 'table'; onClose?: () => void }) {
  const mine = useAccount((s) => s.characters)
  const all = useMemo(() => [...MESA_ASSETS, ...mine], [mine])
  const save = useAccount((s) => s.saveCharacter)
  const moveAssets = useAccount((s) => s.moveAssets)
  const removeItem = useAccount((s) => s.deleteCharacter)
  const deleteFolder = useAccount((s) => s.deleteFolder)
  const viewer = useGame((s) => s.viewer)
  const chatOpen = useGame((s) => s.chatOpen)
  const mobile = useIsMobile()
  const gm = mode === 'page' || viewer.kind === 'gm'
  const [tab, setTab] = useState<AssetKind>('character')
  const [folder, setFolder] = useState<string | undefined>()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [editing, setEditing] = useState<Character | 'new' | null>(null) // personagem da mesa: abre como "salvar uma cópia"
  const [folderEdit, setFolderEdit] = useState<Character | 'new' | null>(null)
  const [busy, setBusy] = useState(0)
  const [dropping, setDropping] = useState(false)
  const [big, setBig] = useState(mode === 'page')
  const file = useRef<HTMLInputElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const tabs = gm ? TABS : TABS.slice(0, 1)

  const inTab = useMemo(() => all.filter((c) => (kindOf(c) === 'folder' ? (c.tab ?? 'character') === tab : kindOf(c) === tab)), [all, tab])
  const here = q.trim()
    ? inTab.filter((c) => kindOf(c) !== 'folder' && c.name.toLowerCase().includes(q.trim().toLowerCase()))
    : inTab.filter((c) => (c.folder ?? undefined) === folder)
  const folders = here.filter((c) => kindOf(c) === 'folder').sort((a, b) => Number(isMesa(b.id)) - Number(isMesa(a.id)) || a.name.localeCompare(b.name))
  const items = here.filter((c) => kindOf(c) !== 'folder').sort((a, b) => a.name.localeCompare(b.name))
  const path: Character[] = []
  for (let f = all.find((c) => c.id === folder); f; f = all.find((c) => c.id === f!.folder)) path.unshift(f)
  const chosen = all.filter((c) => sel.includes(c.id))

  // trocar de aba/pasta limpa a seleção
  const goFolder = (f: string | undefined) => {
    setFolder(f)
    setSel([])
  }
  const goTab = (t: AssetKind) => {
    setTab(t)
    goFolder(undefined)
  }

  /** "Adicionar": várias imagens de uma vez (escolher ou arrastar os arquivos para cá). */
  const addFiles = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'))
    if (!imgs.length) return notify('Só imagens (PNG, WebP, JPG, GIF).')
    setBusy(imgs.length)
    let ok = 0
    for (const f of imgs) {
      try {
        const image = await shrinkImage(f, tab === 'image' ? { side: 1280, quality: 0.82 } : {})
        await save({
          name: nameFromFile(f.name),
          klass: '',
          level: 1,
          hpMax: 10,
          ac: 12,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          notes: '',
          image,
          kind: tab,
          ...(folder && folder !== MESA_FOLDER ? { folder } : {}),
          ...(tab === 'prop' ? { size: 0.6 } : {}),
        })
        ok++
      } catch (e) {
        console.warn('[acervo] não deu para salvar', f.name, e)
      }
      setBusy((n) => n - 1)
    }
    setBusy(0)
    notify(ok === imgs.length ? `${ok} ${ok === 1 ? 'item adicionado' : 'itens adicionados'}` : `${ok} de ${imgs.length} adicionados (alguma imagem falhou)`)
  }

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  // ─── ações da mesa ───
  const place = (list: Character[], at?: { sceneId: string; pos: { x: number; y: number } }) => {
    const g = useGame.getState()
    g.startPlacing(list.map(tokenFromAsset))
    if (at) g.placeAt(at.sceneId, at.pos)
    else {
      if (mobile || big) onClose?.()
    }
    setSel([])
  }
  const playAs = (c: Character) => {
    useGame.getState().playAs({ id: c.id, name: c.name, color: c.color, image: c.image, hpMax: c.hpMax })
    onClose?.()
  }

  /** Arrastar um card até o mapa (computador). */
  const drag = useRef<{ id: string; x: number; y: number; ghost?: HTMLElement } | null>(null)
  const onCardDown = (e: React.PointerEvent, c: Character) => {
    if (mode !== 'table' || viewer.kind !== 'gm' || kindOf(c) === 'image' || e.button) return
    drag.current = { id: c.id, x: e.clientX, y: e.clientY }
    const moveH = (ev: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.ghost && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 8) {
        const g = document.createElement('div')
        const list = sel.includes(c.id) ? chosen : [c]
        g.className = 'pointer-events-none fixed top-0 left-0 z-[90] flex items-end'
        g.innerHTML = list
          .slice(0, 4)
          .map((a, i) => `<img src="${a.image ?? ''}" style="height:96px;margin-left:${i ? -40 : 0}px;filter:drop-shadow(0 6px 8px #000a)"/>`)
          .join('') + (list.length > 1 ? `<span style="margin-left:4px;background:#d9b45a;color:#15121b;border-radius:99px;padding:0 6px;font:700 12px sans-serif">${list.length}</span>` : '')
        document.body.appendChild(g)
        d.ghost = g
        root.current?.style.setProperty('filter', 'opacity(.35)')
      }
      if (d.ghost) d.ghost.style.transform = `translate(${ev.clientX - 30}px, ${ev.clientY - 90}px)`
    }
    const upH = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', moveH)
      window.removeEventListener('pointerup', upH)
      window.removeEventListener('pointercancel', upH)
      const d = drag.current
      drag.current = null
      root.current?.style.removeProperty('filter')
      if (!d?.ghost) return
      d.ghost.remove()
      if (ev.type !== 'pointerup') return
      // soltou em cima do próprio acervo: não coloca
      const r = root.current?.getBoundingClientRect()
      if (r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) return
      const at = cellAtClient(ev.clientX, ev.clientY)
      if (!at) return notify('Solte em cima do mapa')
      place(sel.includes(c.id) ? chosen : [c], at)
      // o navegador pode mandar um "click" logo depois de soltar: ignora só esse
      clickBlock.current = true
      setTimeout(() => (clickBlock.current = false), 60)
    }
    window.addEventListener('pointermove', moveH)
    window.addEventListener('pointerup', upH)
    window.addEventListener('pointercancel', upH)
  }
  const clickBlock = useRef(false)

  const onCardClick = (c: Character) => {
    if (clickBlock.current) {
      clickBlock.current = false
      return
    }
    if (mode === 'page') return setEditing(c)
    toggle(c.id)
  }

  // ─── layout ───
  const header = (
    <div className="flex flex-wrap items-center gap-2 border-b border-white/8 px-3 py-2">
      <div className="flex min-w-0 items-center gap-1 text-sm">
        <button className={`title truncate font-bold ${folder ? 'text-white/55 hover:text-white' : 'text-gold-soft'}`} onClick={() => goFolder(undefined)}>
          Acervo
        </button>
        {path.map((f) => (
          <span key={f.id} className="flex min-w-0 items-center gap-1">
            <ChevronRight size={14} className="shrink-0 text-white/30" />
            <button className={`truncate font-semibold ${f.id === folder ? 'text-gold-soft' : 'text-white/55 hover:text-white'}`} onClick={() => goFolder(f.id)}>
              {f.name}
            </button>
          </span>
        ))}
      </div>
      <div className="flex-1" />
      <label className="flex h-9 min-w-0 flex-1 basis-40 items-center gap-2 rounded-full bg-black/30 px-3 ring-1 ring-white/10 focus-within:ring-gold/50 sm:max-w-64">
        <Search size={15} className="shrink-0 text-white/40" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        {q && (
          <button onClick={() => setQ('')} aria-label="Limpar busca">
            <X size={14} className="text-white/50" />
          </button>
        )}
      </label>
      <button className="icon-btn tip h-9 w-9" data-tip="Nova pasta" aria-label="Nova pasta" onClick={() => setFolderEdit('new')}>
        <FolderPlus size={18} />
      </button>
      <button className="btn btn-gold h-9 min-h-9 px-3 text-sm" onClick={() => file.current?.click()}>
        {busy ? `Enviando ${busy}…` : 'Adicionar'} <Plus size={16} />
      </button>
      {mode === 'table' && !mobile && (
        <button className="icon-btn h-9 w-9" aria-label={big ? 'Diminuir' : 'Tela cheia'} onClick={() => setBig(!big)}>
          {big ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>
      )}
      {onClose && (
        <button className="icon-btn h-9 w-9" aria-label="Fechar acervo" onClick={onClose}>
          <X size={18} />
        </button>
      )}
      <input
        ref={file}
        type="file"
        multiple
        accept="image/png,image/webp,image/jpeg,image/gif"
        hidden
        onChange={(e) => {
          const fs = [...(e.target.files ?? [])]
          e.target.value = ''
          void addFiles(fs)
        }}
      />
    </div>
  )

  const tabBar = tabs.length > 1 && (
    <div className="flex border-b border-white/8" role="tablist">
      {tabs.map((t) => {
        const Icon = KIND_ICON[t.id]
        const on = t.id === tab
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => goTab(t.id)}
            className={`flex h-10 flex-1 items-center justify-center gap-2 text-[13px] font-semibold transition ${
              on ? 'bg-white/8 text-gold-soft shadow-[inset_0_-2px_0_#d9b45a]' : 'text-white/55 hover:bg-white/4 hover:text-white'
            }`}
          >
            <Icon size={15} /> {t.label}
          </button>
        )
      })}
    </div>
  )

  const cardSize = mode === 'page' || big ? 'minmax(150px,1fr)' : 'minmax(112px,1fr)'
  const grid = (
    <div
      className={`scroll-thin relative min-h-0 flex-1 overflow-y-auto p-3 ${dropping ? 'bg-gold/5 ring-2 ring-gold/50 ring-inset' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDropping(true)
        }
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDropping(false)
        void addFiles([...e.dataTransfer.files])
      }}
    >
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fill, ${cardSize})` }}>
        {folders.map((f) => (
          <FolderCard key={f.id} f={f} count={all.filter((c) => c.folder === f.id).length} onOpen={() => goFolder(f.id)} onEdit={isMesa(f.id) ? undefined : () => setFolderEdit(f)} />
        ))}
        {items.map((c) => (
          <AssetCard
            key={c.id}
            c={c}
            selected={sel.includes(c.id)}
            selectable={mode === 'table' || sel.length > 0}
            onSelect={() => toggle(c.id)}
            onClick={() => onCardClick(c)}
            onPointerDown={(e) => onCardDown(e, c)}
            onEdit={() => setEditing(c)}
          />
        ))}
        {!q && folder !== MESA_FOLDER && (
          <button
            onClick={() => (tab === 'character' && mode === 'page' ? setEditing('new') : file.current?.click())}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-gold/30 text-gold-soft/75 transition hover:border-gold/70 hover:bg-gold/5"
          >
            <Plus size={24} />
            <span className="px-2 text-center text-xs font-semibold">{tab === 'character' && mode === 'page' ? 'Novo personagem' : 'Adicionar imagens'}</span>
          </button>
        )}
      </div>
      {!items.length && !folders.length && (
        <p className="mt-4 text-center text-sm text-white/40">
          {q
            ? 'Nada com esse nome.'
            : tab === 'character'
              ? 'Arraste imagens de personagens para cá (corpo inteiro, fundo transparente) ou clique em Adicionar.'
              : tab === 'prop'
                ? 'Objetos: baú, mesa, carroça, armadilha… Viram peças no mapa.'
                : 'Imagens para mostrar aos jogadores: cartas, pistas, retratos, mapas.'}
        </p>
      )}
    </div>
  )

  const actionBar = sel.length > 0 && (
    <div className="flex flex-wrap items-center gap-2 border-t border-white/8 bg-black/25 px-3 py-2">
      <span className="text-xs text-white/60">
        {sel.length} {sel.length === 1 ? 'selecionado' : 'selecionados'}
      </span>
      <button className="text-xs text-white/45 underline" onClick={() => setSel([])}>
        limpar
      </button>
      <div className="flex-1" />
      {mode === 'table' && viewer.kind === 'gm' && tab !== 'image' && (
        <button className="btn btn-gold h-9 min-h-9 px-3 text-sm" onClick={() => place(chosen)}>
          <MapPin size={15} /> Colocar no mapa
        </button>
      )}
      {mode === 'table' && viewer.kind === 'gm' && chosen.length === 1 && chosen[0].image && <ShowButton a={chosen[0]} onDone={() => setSel([])} />}
      {mode === 'table' && viewer.kind === 'player' && chosen.length === 1 && (
        <button className="btn btn-gold h-9 min-h-9 px-3 text-sm" onClick={() => playAs(chosen[0])}>
          <UserRound size={15} /> Jogar com este
        </button>
      )}
      {mode === 'page' && (
        <>
          <MoveTo folders={inTab.filter((c) => kindOf(c) === 'folder' && !isMesa(c.id))} onMove={(f) => void moveAssets(sel.filter((id) => !isMesa(id)), f).then(() => setSel([]))} />
          <button
            className="btn h-9 min-h-9 px-3 text-sm text-[#ff9b8f]"
            onClick={() => {
              if (confirmDelete(`${sel.length} itens`)) {
                sel.filter((id) => !isMesa(id)).forEach((id) => void removeItem(id))
                setSel([])
              }
            }}
          >
            <Trash2 size={15} /> Excluir
          </button>
        </>
      )}
    </div>
  )

  const hint =
    folder === MESA_FOLDER && !sel.length ? (
      <div className="border-t border-white/8 px-3 py-1.5 text-[11px] text-white/40">
        Prontos para usar, com animação de andar, sentar e lutar. O lápis salva uma cópia no seu acervo (para mudar nome, vida…).
      </div>
    ) : mode === 'table' && viewer.kind === 'gm' && !sel.length && !mobile ? (
      <div className="border-t border-white/8 px-3 py-1.5 text-[11px] text-white/40">
        {tab === 'image' ? 'Clique numa imagem e em “Mostrar” para abrir na tela dos jogadores.' : 'Arraste um card para o mapa, ou clique para selecionar vários e “Colocar no mapa”.'}
      </div>
    ) : null

  const body = (
    <>
      {header}
      {tabBar}
      {grid}
      {actionBar || hint}
      {editing && (
        <CharacterEditor
          initial={editing === 'new' || isMesa(editing.id) ? undefined : editing}
          template={editing !== 'new' && isMesa(editing.id) ? mesaTemplate(editing) : undefined}
          kind={tab}
          folder={folder === MESA_FOLDER ? undefined : folder}
          onClose={() => setEditing(null)}
        />
      )}
      {folderEdit && (
        <FolderEditor
          initial={folderEdit === 'new' ? undefined : folderEdit}
          onClose={() => setFolderEdit(null)}
          onSave={async (name) => {
            if (folderEdit === 'new')
              await save({ name, klass: '', level: 1, hpMax: 1, ac: 10, color: '#4f9a3a', notes: '', kind: 'folder', tab, ...(folder && folder !== MESA_FOLDER ? { folder } : {}) })
            else await save({ ...folderEdit, name })
            setFolderEdit(null)
          }}
          onDelete={
            folderEdit === 'new'
              ? undefined
              : async () => {
                  await deleteFolder(folderEdit.id)
                  if (folder === folderEdit.id) goFolder(folderEdit.folder)
                  setFolderEdit(null)
                }
          }
        />
      )}
    </>
  )

  if (mode === 'page')
    return (
      <div ref={root} className="panel flex h-[calc(100vh-190px)] min-h-[420px] flex-col overflow-hidden">
        {body}
      </div>
    )
  if (mobile || big)
    return (
      <div className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-6" onClick={onClose}>
        <div
          ref={root}
          className={`panel anim-rise flex w-full flex-col overflow-hidden ${mobile ? 'h-[78vh] rounded-b-none' : 'h-full max-w-6xl'}`}
          onClick={(e) => e.stopPropagation()}
        >
          {body}
        </div>
      </div>
    )
  // computador: doca embaixo, o mapa continua visível em cima (arrasta daqui para lá)
  return (
    <div ref={root} className="panel anim-rise pointer-events-auto absolute bottom-3 left-[72px] z-30 flex h-[330px] flex-col overflow-hidden" style={{ right: chatOpen ? 350 : 12 }}>
      {body}
    </div>
  )
}

/** Card como o do Owlbear: imagem grande, nome embaixo e o lápis para editar. */
function AssetCard({
  c,
  selected,
  selectable,
  onSelect,
  onClick,
  onPointerDown,
  onEdit,
}: {
  c: Character
  selected: boolean
  selectable: boolean
  onSelect: () => void
  onClick: () => void
  onPointerDown: (e: React.PointerEvent) => void
  onEdit: () => void
}) {
  const k = kindOf(c)
  return (
    <div
      className={`group relative aspect-square cursor-pointer touch-manipulation overflow-hidden rounded-xl bg-[#211d2a] ring-1 transition select-none ${
        selected ? 'ring-2 ring-gold' : 'ring-white/8 hover:ring-gold/40'
      }`}
      style={{ background: `radial-gradient(circle at 50% 100%, ${c.color}40, transparent 70%), #211d2a` }}
      onClick={onClick}
      onPointerDown={onPointerDown}
      title={c.name}
    >
      {c.image ? (
        <img
          src={c.image}
          alt=""
          draggable={false}
          className={`absolute inset-0 h-full w-full ${k === 'character' ? 'object-cover object-top' : 'object-contain p-2'}`}
        />
      ) : (
        <span className="title absolute inset-0 flex items-center justify-center text-5xl font-bold" style={{ color: c.color }}>
          {c.name.charAt(0)}
        </span>
      )}
      <button
        aria-label={selected ? 'Tirar da seleção' : 'Selecionar'}
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full ring-1 transition ${
          selected ? 'bg-gold text-ink ring-gold' : `bg-black/45 text-transparent ring-white/40 ${selectable ? '' : 'opacity-0 group-hover:opacity-100'}`
        }`}
      >
        <Check size={14} />
      </button>
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-2 pt-6 pb-1.5">
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{c.name}</span>
        <button
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/80 hover:bg-white/10 hover:text-white"
          aria-label={`Editar ${c.name}`}
          onClick={(e) => {
            e.stopPropagation()
            onEdit()
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Pencil size={15} />
        </button>
      </div>
    </div>
  )
}

function FolderCard({ f, count, onOpen, onEdit }: { f: Character; count: number; onOpen: () => void; onEdit?: () => void }) {
  const initials = f.name.trim().slice(0, 2)
  const gold = isMesa(f.id)
  return (
    <div className="group relative aspect-square cursor-pointer overflow-hidden rounded-xl bg-[#211d2a] ring-1 ring-white/8 transition hover:ring-gold/40" onClick={onOpen} title={f.name}>
      <div className="absolute inset-0 flex items-center justify-center pb-6">
        <svg viewBox="0 0 64 52" className="w-[42%] drop-shadow-[0_4px_6px_rgb(0_0_0/.4)]">
          <path d="M4 8a4 4 0 0 1 4-4h16l6 6h26a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill={gold ? '#9c7a2c' : '#3f8f2c'} />
          <path d="M4 16a4 4 0 0 1 4-4h48a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill={gold ? '#d9b45a' : '#5fae3e'} />
          <text x="32" y="36" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
            {initials}
          </text>
        </svg>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/90 to-transparent px-2 pt-6 pb-1.5">
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
          {f.name} <span className="font-normal text-white/40">· {count}</span>
        </span>
        {onEdit && (
          <button
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/80 hover:bg-white/10 hover:text-white"
            aria-label={`Editar pasta ${f.name}`}
            onClick={(e) => {
              e.stopPropagation()
              onEdit()
            }}
          >
            <Pencil size={15} />
          </button>
        )}
      </div>
    </div>
  )
}

function FolderEditor({
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  initial?: Character
  onClose: () => void
  onSave: (name: string) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [name, setName] = useState(initial?.name ?? '')
  return (
    <div className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <form
        className="panel anim-rise w-full max-w-sm p-4"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) void onSave(name.trim())
        }}
      >
        <div className="title mb-3 text-lg font-bold text-gold-soft">{initial ? 'Pasta' : 'Nova pasta'}</div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Alunos 1-B" className="inp" autoFocus />
        <div className="mt-4 flex items-center gap-2">
          {onDelete && (
            <button
              type="button"
              className="btn text-xs text-[#ff9b8f]"
              onClick={() => {
                if (confirmDelete(initial!.name)) void onDelete()
              }}
              title="O que está dentro não é apagado: volta para fora da pasta"
            >
              <Trash2 size={14} /> Apagar pasta
            </button>
          )}
          <div className="flex-1" />
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-gold disabled:opacity-40" disabled={!name.trim()}>
            Salvar
          </button>
        </div>
      </form>
    </div>
  )
}

function MoveTo({ folders, onMove }: { folders: Character[]; onMove: (f: string | undefined) => void }) {
  return (
    <label className="btn relative h-9 min-h-9 cursor-pointer px-3 text-sm">
      <FolderInput size={15} /> Mover para…
      <select
        className="absolute inset-0 cursor-pointer opacity-0"
        value=""
        onChange={(e) => onMove(e.target.value === '__raiz' ? undefined : e.target.value)}
        aria-label="Mover para a pasta"
      >
        <option value="" disabled>
          Mover para…
        </option>
        <option value="__raiz">Fora das pastas</option>
        {folders.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Mestre: mostra a imagem grande na tela de todos (ou só de um jogador). */
function ShowButton({ a, onDone }: { a: Character; onDone: () => void }) {
  const tokens = useGame((s) => s.tokens)
  const [open, setOpen] = useState(false)
  const players = Object.values(tokens).filter((t) => t.ownerId && !t.prop)
  const show = (to: { id: string; name: string } | 'all') => {
    useGame.getState().showImage(a.image!, a.name, to)
    setOpen(false)
    onDone()
  }
  return (
    <div className="relative">
      <button className="btn h-9 min-h-9 px-3 text-sm" onClick={() => setOpen(!open)}>
        <Eye size={15} /> Mostrar
      </button>
      {open && (
        <div className="panel anim-rise absolute right-0 bottom-full z-10 mb-2 w-56 p-1.5">
          <button className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-gold-soft hover:bg-white/6" onClick={() => show('all')}>
            Para todos
          </button>
          {players.map((t) => (
            <button key={t.id} className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-white/6" onClick={() => show({ id: t.ownerId!, name: t.name })}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} /> Só para {t.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

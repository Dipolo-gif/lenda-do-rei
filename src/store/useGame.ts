import { create } from 'zustand'
import { INITIAL_TOKENS, SCENES, START_POS, START_SCENE } from '../data/scenes'
import { blockedCells, inBounds, key, samePos } from '../lib/grid'
import { describe, rollFormula } from '../lib/dice'
import { getSync, setSync } from '../online/syncRef'
import { walkSpeedFor, canControl, checkMove, combatStatus, doorStatus, fmtM, freeCellNear, onRoof, pathLength, pathMeters, seatSpot } from '../lib/rules'
import type { Area, AreaShape, ChatMessage, Combat, DiceResult, DoorState, GridPos, Scene, Seat, Token, Viewer } from '../types'

// ─── Estado do cliente ───────────────────────────────────────────────
// Hoje tudo é local. Na etapa 3, as ações (mover, rolar, falar…) viram
// eventos para o servidor, que devolve as mudanças só para quem deve ver.

const FADE_MS = 320

export type Tool = 'move' | 'ruler' | 'ping' | 'area'
/** O que o Mestre escolheu para colocar no mapa. */
export type NewToken = { name: string; color: string; model: Token['model']; image?: string; hp: number; hidden?: boolean; ownerId?: string; size?: number; prop?: boolean; sheet?: string; sheetCols?: 3 | 5 }
/** Imagem que o Mestre mostrou (abre grande na tela). */
export type Handout = { id: string; image: string; title: string; from: string }
export type Ping = { id: number; sceneId: string; x: number; z: number; color: string; t: number }
export type Ruler = { sceneId: string; from: GridPos; to: GridPos } | null

type GameState = {
  started: boolean // está dentro de uma mesa?
  campaign: EnterInfo['campaign'] | null
  tableCode: string
  scenes: Record<string, Scene>
  tokens: Record<string, Token>
  viewer: Viewer
  gmSceneId: string
  fade: 'idle' | 'out' | 'in'
  toast: string | null
  night: boolean // dia/noite (só o Mestre controla)
  combat: Combat | null // combate por turnos (o Mestre declara)
  doors: Record<string, DoorState> // portas trancadas / liberadas pelo Mestre (id do portal → estado)
  fog: boolean // visão e escuridão: jogadores só veem o que o personagem enxerga
  areas: Record<string, Area> // áreas desenhadas no mapa
  areaShape: AreaShape
  areaColor: string
  areaDraft: Omit<Area, 'id' | 'color' | 'by'> | null // área sendo desenhada agora
  me: string // id da conta de quem está jogando (para mensagens secretas)
  secretPopup: ChatMessage | null // mensagem secreta que acabou de chegar
  hiQuality: boolean // sombras suaves + oclusão de ambiente
  arrivals: Record<string, number> // token → hora em que passou por um portal (para comemorar)
  walks: Record<string, GridPos[]> // último caminho de cada token (a animação segue ele)

  tool: Tool
  ruler: Ruler
  pings: Ping[]
  menuTokenId: string | null // token com o menu aberto
  placing: NewToken[] | null // Mestre escolheu personagens/objetos e vai clicar no mapa para colocar
  panel: 'none' | 'scenes' | 'help' | 'add' // painéis da barra de ferramentas ('add' = acervo)
  handout: Handout | null // imagem mostrada pelo Mestre, aberta agora
  chatOpen: boolean
  messages: ChatMessage[]
  lastRoll: { id: string; who: string; color: string; roll: DiceResult } | null // resultado grande na tela
  focus: { sceneId: string; pos: GridPos; n: number } | null // pedido para a câmera ir até um ponto

  enter: (info: EnterInfo) => void
  leave: () => void
  setViewer: (v: Viewer) => void
  setGmScene: (id: string) => void
  moveToken: (tokenId: string, to: GridPos) => boolean
  /** Senta na casa (cadeira, banco, sofá, chão). Se precisar, anda até lá antes. */
  sit: (tokenId: string, cell: GridPos, dir?: Seat['dir']) => boolean
  /** Levanta (andar também levanta). */
  stand: (tokenId: string) => void
  toggleNight: () => void
  toggleQuality: () => void
  setTool: (t: Tool) => void
  setRuler: (r: Ruler) => void
  ping: (sceneId: string, x: number, z: number) => void
  showPing: (sceneId: string, x: number, z: number, color: string) => void // só desenha (ping vindo da rede)
  openMenu: (id: string | null) => void
  setPanel: (p: GameState['panel']) => void
  setChatOpen: (open: boolean) => void
  updateToken: (id: string, patch: Partial<Token>) => void
  /** Mestre: escolhe o que colocar (o próximo clique no mapa coloca tudo junto) */
  startPlacing: (t: NewToken[] | null) => void
  /** coloca o que foi escolhido nesta casa (ou nas mais perto livres) */
  placeAt: (sceneId: string, pos: GridPos) => void
  /** Mestre: cria uma cópia do token do lado dele */
  duplicateToken: (id: string) => void
  /** Mestre: mostra uma imagem grande para todos ('all') ou para um jogador */
  showImage: (image: string, title: string, to: { id: string; name: string } | 'all') => void
  /** Jogador: troca o próprio personagem por outro do acervo (mesmo lugar no mapa) */
  playAs: (c: { id: string; name: string; color: string; image?: string; hpMax: number; sheet?: string; sheetCols?: 3 | 5 }) => void
  /** Mestre: tira um token do mapa */
  removeToken: (id: string) => void
  /** Mestre: declara combate na cena que está vendo (rola iniciativa de todos) */
  startCombat: () => void
  /** passa a vez (Mestre, ou o jogador da vez) */
  nextTurn: () => void
  /** Mestre: encerra o combate (movimento volta a ser livre) */
  endCombat: () => void
  /** Mestre: tranca, libera (mesmo com guarda) ou volta ao normal uma porta */
  setDoor: (portalId: string, state: DoorState | null) => void
  /** Mestre: liga/desliga a visão limitada dos jogadores */
  toggleFog: () => void
  addArea: (a: Omit<Area, 'id' | 'by' | 'color'>) => void
  /** mensagem secreta: Mestre → jogador, ou jogador → Mestre ('gm') */
  whisper: (text: string, to: { id: string; name: string }, image?: string) => void
  removeArea: (id: string) => void
  sendToScene: (tokenId: string, sceneId: string) => void
  focusOn: (tokenId: string) => void
  say: (text: string) => void
  roll: (formula: string, opts?: { mode?: 'adv' | 'dis'; secret?: boolean; label?: string }) => boolean
}

const tokensById = Object.fromEntries(INITIAL_TOKENS.map((t) => [t.id, t]))
let msgSeq = 0
const newId = () => `m${Date.now().toString(36)}${(msgSeq++).toString(36)}`

/** Token do jogador (cada jogador controla o token em que ele é o dono). */
export function playerToken(tokens: Record<string, Token>, playerId: string) {
  // o personagem com que ele entrou na mesa vem primeiro; depois, outros que o Mestre deu a ele
  const mine = Object.values(tokens).filter((t) => t.ownerId === playerId)
  return mine.find((t) => t.id.startsWith('pc_')) ?? mine.sort((a, b) => a.id.localeCompare(b.id))[0]
}

/** Nome e cor de quem está usando esta tela. */
export function whoAmI(s: Pick<GameState, 'viewer' | 'tokens'>) {
  if (s.viewer.kind === 'gm') return { name: 'Mestre', color: '#b07cf0' }
  const t = playerToken(s.tokens, s.viewer.playerId)
  return t ? { name: t.name.replace(/^[A-Z] · /, ''), color: t.color } : { name: 'Jogador', color: '#ccc' }
}

/** O que a tela de campanhas manda para o jogo ao entrar numa mesa. */
export type EnterInfo = {
  campaign: { id: string; name: string; code: string }
  role: 'gm' | 'player'
  user: { id: string; name: string }
  character?: { id: string; name: string; color: string; image?: string; hpMax: number; sheet?: string; sheetCols?: 3 | 5 }
}

export const useGame = create<GameState>((set, get) => {
  let toastTimer: ReturnType<typeof setTimeout> | undefined
  const toast = (msg: string) => {
    set({ toast: msg })
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => set({ toast: null }), 1800)
  }
  const patchToken = (id: string, patch: Partial<Token>) =>
    set((s) => ({ tokens: { ...s.tokens, [id]: { ...s.tokens[id], ...patch } } }))
  const post = (m: Omit<ChatMessage, 'id' | 'time'>) => {
    const msg = { ...m, id: newId(), time: Date.now() }
    set((s) => ({ messages: [...s.messages.slice(-199), msg] }))
    if (!m.secret) getSync()?.message(msg)
  }
  /** muda o combate aqui e na mesa online */
  const setCombat = (combat: Combat | null) => {
    set({ combat })
    getSync()?.campaign({ combat })
  }
  /** muda um token aqui e manda para a mesa online (se houver) */
  const changeToken = (id: string, patch: Partial<Token>, extra: { walk?: GridPos[]; arrived?: boolean } = {}) => {
    patchToken(id, patch)
    getSync()?.token(id, { ...patch, ...extra })
  }

  return {
    started: false,
    campaign: null,
    tableCode: `VALD-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    scenes: SCENES,
    tokens: tokensById,
    viewer: { kind: 'player', playerId: 'A' },
    gmSceneId: START_SCENE,
    fade: 'idle',
    toast: null,
    night: false,
    combat: null,
    doors: {},
    fog: true,
    areas: {},
    areaShape: 'circle',
    areaColor: '#e0533d',
    areaDraft: null,
    me: '',
    secretPopup: null,
    hiQuality: true,
    arrivals: {},
    walks: {},
    tool: 'move',
    ruler: null,
    pings: [],
    menuTokenId: null,
    panel: 'none',
    placing: null,
    handout: null,
    chatOpen: typeof window !== 'undefined' && window.innerWidth >= 1100,
    messages: [
      { id: 'boas-vindas', time: Date.now(), who: 'Mesa', color: '#d9b45a', kind: 'system', text: 'Bem-vindos a Cuthullus! Use /r 1d20+5 no chat ou a bandeja de dados para rolar.' },
    ],
    lastRoll: null,
    focus: null,

    enter: ({ campaign, role, user, character }) => {
      set({ campaign, tableCode: campaign.code, menuTokenId: null, panel: 'none', tool: 'move', ruler: null, me: user.id })
      if (role === 'gm' || !character) {
        set({ viewer: { kind: 'gm' }, started: true })
        return
      }
      // o personagem da biblioteca vira (ou atualiza) um token na mesa
      const id = `pc_${character.id}`
      const tokens = get().tokens
      const found = tokens[id]
      // personagem num mapa que não existe mais → volta para o mapa inicial
      const existing = found && get().scenes[found.sceneId] ? found : undefined
      const valid = existing && inBounds(existing.pos, get().scenes[existing.sceneId]) && !blockedCells(get().scenes[existing.sceneId]).has(key(existing.pos))
      const base = {
        id,
        model: 'knight' as const,
        conditions: [],
        ...existing,
        ...(valid ? {} : { sceneId: START_SCENE, pos: freeCellNear(tokens, SCENES[START_SCENE], START_POS, id) }),
      }
      const hp = existing?.hp ? { cur: Math.min(existing.hp.cur, character.hpMax), max: character.hpMax } : { cur: character.hpMax, max: character.hpMax }
      changeToken(id, { ...base, ownerId: user.id, name: character.name, color: character.color, image: character.image, sheet: character.sheet, sheetCols: character.sheetCols, hp })
      set({ viewer: { kind: 'player', playerId: user.id }, started: true })
      if (!existing) post({ who: 'Mesa', color: '#d9b45a', kind: 'system', text: `${character.name} (${user.name}) entrou na mesa.` })
    },
    leave: () => {
      setSync(null) // desliga a mesa online (se houver)
      set({ started: false, menuTokenId: null, panel: 'none', combat: null, placing: null, doors: {}, areas: {}, areaDraft: null })
    },
    setViewer: (viewer) => set({ viewer, menuTokenId: null, ruler: null }),
    setGmScene: (gmSceneId) => set({ gmSceneId, menuTokenId: null, ruler: null }),
    toggleNight: () => {
      const night = !get().night
      set({ night })
      getSync()?.campaign({ night })
      post({ who: 'Mesa', color: '#d9b45a', kind: 'system', text: night ? 'A noite caiu sobre Cuthullus.' : 'O sol nasceu em Cuthullus.' })
    },
    toggleQuality: () => set((s) => ({ hiQuality: !s.hiQuality })),
    setTool: (tool) => set({ tool, ruler: null, areaDraft: null }),
    setRuler: (ruler) => set({ ruler }),
    ping: (sceneId, x, z) => {
      const me = whoAmI(get())
      get().showPing(sceneId, x, z, me.color)
      getSync()?.ping({ sceneId, x, z, color: me.color })
    },
    showPing: (sceneId, x, z, color) => {
      const p: Ping = { id: Date.now() + Math.random(), sceneId, x, z, color, t: performance.now() }
      set((s) => ({ pings: [...s.pings, p] }))
      setTimeout(() => set((s) => ({ pings: s.pings.filter((q) => q.id !== p.id) })), 2600)
    },
    openMenu: (menuTokenId) => set({ menuTokenId }),
    setPanel: (panel) => set((s) => ({ panel: s.panel === panel ? 'none' : panel, menuTokenId: null })),
    setChatOpen: (chatOpen) => set({ chatOpen }),
    updateToken: (id, patch) => changeToken(id, patch),
    startPlacing: (placing) => set({ placing, menuTokenId: null, tool: 'move', ruler: null }),
    placeAt: (sceneId, at) => {
      const s = get()
      const list = s.placing
      const scene = s.scenes[sceneId]
      if (!list?.length || !scene) return
      set({ placing: null })
      let lastId = ''
      for (const t of list) {
        const id = `tk_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
        const pos = freeCellNear(get().tokens, scene, at, id)
        const token: Token = {
          id,
          name: t.name,
          color: t.color,
          model: t.model,
          ...(t.image ? { image: t.image } : {}),
          ...(t.sheet ? { sheet: t.sheet, sheetCols: t.sheetCols ?? 5 } : {}),
          ownerId: t.ownerId ?? null,
          ...(t.prop ? { prop: true } : { hp: { cur: t.hp, max: t.hp } }),
          ...(t.size && t.size !== 1 ? { size: t.size } : {}),
          conditions: [],
          hidden: !!t.hidden,
          sceneId,
          pos,
        }
        lastId = id
        changeToken(id, token, { arrived: true })
        const c = get().combat
        if (c && c.sceneId === sceneId && !t.prop) {
          const roll = 1 + Math.floor(Math.random() * 20)
          setCombat({ ...c, order: [...c.order, id], init: { ...c.init, [id]: roll } })
        }
        set((st) => ({ arrivals: { ...st.arrivals, [id]: performance.now() } }))
      }
      if (list.length === 1 && get().panel !== 'add') set({ menuTokenId: lastId })
      else toast(`${list.length} colocados no mapa`)
    },
    duplicateToken: (id) => {
      const s = get()
      const t = s.tokens[id]
      if (!t) return
      const scene = s.scenes[t.sceneId]
      const nid = `tk_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      const pos = freeCellNear(s.tokens, scene, { x: t.pos.x + 1, y: t.pos.y }, nid)
      // a cópia é sempre NPC (sem dono), no mesmo estado do original
      const { seat: _seat, ...rest } = t
      void _seat
      const name = /\s\d+$/.test(t.name) ? t.name.replace(/\d+$/, (n) => String(Number(n) + 1)) : `${t.name} 2`
      const copy: Token = { ...rest, id: nid, ownerId: null, pos, name, ...(t.hp ? { hp: { ...t.hp } } : {}) }
      changeToken(nid, copy, { arrived: true })
      set((st) => ({ arrivals: { ...st.arrivals, [nid]: performance.now() }, menuTokenId: nid }))
    },
    showImage: (image, title, to) => {
      const me = whoAmI(get())
      const text = title || 'Imagem'
      if (to === 'all') post({ who: me.name, color: me.color, kind: 'chat', text, image, show: true })
      else {
        const msg: ChatMessage = {
          id: newId(), time: Date.now(), who: me.name, color: me.color, kind: 'whisper', text,
          from: get().me, to: to.id, toName: to.name, image, show: true,
        }
        set((s) => ({ messages: [...s.messages.slice(-199), msg] }))
        getSync()?.whisper(msg)
      }
      toast(to === 'all' ? 'Imagem mostrada para todos' : `Imagem mostrada para ${to.name}`)
    },
    playAs: (c) => {
      const s = get()
      if (s.viewer.kind !== 'player') return
      const mine = playerToken(s.tokens, s.viewer.playerId)
      if (!mine) return
      changeToken(mine.id, {
        name: c.name, color: c.color, image: c.image, sheet: c.sheet, sheetCols: c.sheetCols, hp: { cur: c.hpMax, max: c.hpMax },
      })
      toast(`Agora você joga com ${c.name}`)
    },
    removeToken: (id) => {
      set((s) => {
        const tokens = { ...s.tokens }
        delete tokens[id]
        return { tokens, menuTokenId: s.menuTokenId === id ? null : s.menuTokenId }
      })
      getSync()?.remove(id)
      const c = get().combat
      if (c?.order.includes(id)) {
        const i = c.order.indexOf(id)
        const order = c.order.filter((x) => x !== id)
        if (!order.length) return setCombat(null)
        const turn = i < c.turn ? c.turn - 1 : c.turn % order.length
        setCombat({ ...c, order, turn, used: i === c.turn ? 0 : c.used })
      }
    },
    startCombat: () => {
      const s = get()
      const sceneId = s.gmSceneId
      const here = Object.values(s.tokens).filter((t) => t.sceneId === sceneId && !t.prop)
      if (!here.length) return toast('Não há ninguém nesta cena para o combate')
      const init: Record<string, number> = {}
      for (const t of here) init[t.id] = 1 + Math.floor(Math.random() * 20)
      // maior iniciativa primeiro; empate: jogadores antes dos NPCs
      const order = here
        .map((t) => t.id)
        .sort((a, b) => init[b] - init[a] || Number(!!s.tokens[b].ownerId) - Number(!!s.tokens[a].ownerId))
      setCombat({ sceneId, order, init, turn: 0, round: 1, used: 0 })
      const list = order.filter((id) => !s.tokens[id].hidden).map((id) => `${s.tokens[id].name} ${init[id]}`).join(' · ')
      post({ who: 'Mesa', color: '#e0533d', kind: 'system', text: `⚔️ Combate! Iniciativa (d20): ${list}` })
    },
    nextTurn: () => {
      const c = get().combat
      if (!c) return
      const order = c.order.filter((id) => get().tokens[id])
      if (!order.length) return setCombat(null)
      let turn = c.turn + 1
      let round = c.round
      if (turn >= order.length) {
        turn = 0
        round++
      }
      setCombat({ ...c, order, turn, round, used: 0 })
      const t = get().tokens[order[turn]]
      if (t && !t.hidden) post({ who: 'Mesa', color: '#e0533d', kind: 'system', text: `Rodada ${round}: vez de ${t.name}` })
    },
    whisper: (text, to, image) => {
      const me = whoAmI(get())
      const msg: ChatMessage = {
        id: newId(), time: Date.now(), who: me.name, color: me.color, kind: 'whisper', text,
        from: get().me, to: to.id, toName: to.name, ...(image ? { image } : {}),
      }
      set((s) => ({ messages: [...s.messages.slice(-199), msg] }))
      getSync()?.whisper(msg)
    },
    addArea: (a) => {
      const v = get().viewer
      const by = v.kind === 'gm' ? 'gm' : v.playerId
      const area: Area = { ...a, id: `ar_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, color: get().areaColor, by }
      set((s) => ({ areas: { ...s.areas, [area.id]: area } }))
      getSync()?.area(area)
    },
    removeArea: (id) => {
      set((s) => {
        const areas = { ...s.areas }
        delete areas[id]
        return { areas }
      })
      getSync()?.removeArea(id)
    },
    toggleFog: () => {
      const fog = !get().fog
      set({ fog })
      getSync()?.campaign({ fog })
    },
    setDoor: (portalId, state) => {
      const doors = { ...get().doors }
      if (state) doors[portalId] = state
      else delete doors[portalId]
      set({ doors })
      getSync()?.campaign({ doors })
    },
    endCombat: () => {
      if (!get().combat) return
      setCombat(null)
      post({ who: 'Mesa', color: '#e0533d', kind: 'system', text: 'Combate encerrado. Movimento livre de novo.' })
    },

    sendToScene: (tokenId, sceneId) => {
      const { tokens, scenes } = get()
      const target = scenes[sceneId]
      // chega pela "porta" da cena (o primeiro portal), ou no centro
      const door = target.portals.find(p => !p.local)
      const near = door ? door.at : { x: Math.floor(target.width / 2), y: Math.floor(target.depth / 2) }
      const pos = freeCellNear(tokens, target, near, tokenId)
      set((s) => ({ arrivals: { ...s.arrivals, [tokenId]: performance.now() }, walks: { ...s.walks, [tokenId]: [] } }))
      changeToken(tokenId, { sceneId, pos }, { arrived: true })
      post({ who: 'Mesa', color: '#d9b45a', kind: 'system', text: `${tokens[tokenId].name} foi levado para ${target.name}.` })
    },

    focusOn: (tokenId) => {
      const s = get()
      const t = s.tokens[tokenId]
      if (s.viewer.kind === 'gm' && s.gmSceneId !== t.sceneId) set({ gmSceneId: t.sceneId })
      set((st) => ({ focus: { sceneId: t.sceneId, pos: t.pos, n: (st.focus?.n ?? 0) + 1 } }))
    },

    say: (text) => {
      const t = text.trim()
      if (!t) return
      // atalho: /r 1d20+5  (ou /roll)
      const cmd = t.match(/^\/(r|roll|rolar)\s+(.+)$/i)
      if (cmd) {
        if (!get().roll(cmd[2])) toast('Fórmula inválida. Ex.: 1d20+5, 2d6+3')
        return
      }
      const me = whoAmI(get())
      post({ who: me.name, color: me.color, kind: 'chat', text: t })
    },

    roll: (formula, opts = {}) => {
      const r = rollFormula(formula, opts.mode)
      if (!r) return false
      const me = whoAmI(get())
      const secret = !!opts.secret && get().viewer.kind === 'gm'
      const label = opts.label ? `${opts.label}: ` : ''
      const modeTxt = opts.mode === 'adv' ? ' (vantagem)' : opts.mode === 'dis' ? ' (desvantagem)' : ''
      const id = newId()
      set((s) => ({
        messages: [
          ...s.messages.slice(-199),
          { id, time: Date.now(), who: me.name, color: me.color, kind: 'roll', text: `${label}${r.formula}${modeTxt} = ${describe(r)}`, roll: r, secret },
        ],
        lastRoll: { id, who: me.name, color: me.color, roll: r },
      }))
      if (!secret) {
        const m = get().messages.find((x) => x.id === id)
        if (m) getSync()?.message(m)
      }
      return true
    },

    sit: (tokenId, cell, dir) => {
      const { tokens, scenes, viewer, doors } = get()
      const token = tokens[tokenId]
      if (!token || !canControl(viewer, token)) return false
      const scene = scenes[token.sceneId]
      const spot = seatSpot(scene, tokens, tokenId, cell, viewer.kind === 'gm' ? undefined : doors)
      if (!spot) {
        toast('🪑 Não dá pra sentar aí.')
        return false
      }
      // lugar marcado (banco da igreja, sofá, cabine...): senta virado para o lado certo
      const hint = scene.seats?.find(({ box: b }) => cell.x >= b[0] && cell.x <= b[2] && cell.y >= b[1] && cell.y <= b[3])
      let facing = hint?.dir ?? dir ?? spot.dir
      if (!samePos(spot.stand, token.pos)) {
        if (!get().moveToken(tokenId, spot.stand)) return false
        // chegou andando: fica virado para o lado que vinha (ex.: de frente para a mesa)
        const path = get().walks[tokenId] ?? []
        const a = path[path.length - 2], b = path[path.length - 1]
        if (!facing && a && b) {
          const dx = b.x - a.x, dy = b.y - a.y
          facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
        }
      }
      changeToken(tokenId, { seat: { x: cell.x, y: cell.y, dir: facing ?? token.seat?.dir ?? 'down' } })
      set({ menuTokenId: null })
      return true
    },
    stand: (tokenId) => {
      const token = get().tokens[tokenId]
      if (token?.seat && canControl(get().viewer, token)) changeToken(tokenId, { seat: undefined })
    },
    moveToken: (tokenId, to) => {
      const { tokens, scenes, viewer } = get()
      const token = tokens[tokenId]
      const scene = scenes[token.sceneId]
      if (!canControl(viewer, token)) return false

      const check = checkMove(tokens, scene, tokenId, to, viewer.kind === 'gm' ? undefined : get().doors)
      if (!check.ok) {
        // sem as portas daria? então é uma porta interna trancada/vigiada no caminho
        const doorInWay = viewer.kind !== 'gm' && checkMove(tokens, scene, tokenId, to).ok
        toast(doorInWay ? '🔒 Uma porta trancada (ou vigiada) bloqueia o caminho.' : `Não dá: ${check.reason}`)
        return false
      }
      // porta trancada ou vigiada: jogador não passa (o Mestre passa)
      if (check.portal && viewer.kind !== 'gm') {
        const door = doorStatus(scene, check.portal, tokens, get().doors)
        if (door.blocked === 'trancada') {
          toast('🔒 A porta está trancada.')
          return false
        }
        if (door.blocked === 'vigiada') {
          toast(`🛡️ ${door.guard!.name} bloqueia a passagem.`)
          return false
        }
      }
      // combate: só anda na sua vez, e só até o deslocamento (9 m)
      const combat = get().combat
      const st = combatStatus(combat, token)
      if (st.inCombat) {
        if (!st.myTurn && viewer.kind !== 'gm') {
          toast('Combate: espere a sua vez')
          return false
        }
        if (st.myTurn) {
          const cost = pathMeters(check.path, scene)
          if (cost > st.left + 1e-6) {
            toast(st.left > 0 ? `Combate: só restam ${fmtM(st.left)} de movimento` : 'Combate: seu movimento acabou neste turno')
            return false
          }
          setCombat({ ...combat!, used: combat!.used + cost })
        }
      }

      // 1) anda até a casa (inclusive a casa do portal). Cada cliente anima o
      //    caminho sozinho: pela rede vão só a casa final e o caminho.
      set((s) => ({ walks: { ...s.walks, [tokenId]: check.path }, menuTokenId: null }))
      changeToken(tokenId, token.seat ? { pos: to, seat: undefined } : { pos: to }, { walk: check.path })
      if (onRoof(scene, to) !== onRoof(scene, token.pos)) toast(onRoof(scene, to) ? '🧗 Subiu no telhado (de lá se vê mais longe)' : '⬇️ Desceu do telhado')
      if (!check.portal) return true
      const walkMs = (pathLength(check.path) / walkSpeedFor(scene)) * 1000 + 120

      // 2) pisou num portal → teleporta para outra cena
      const portal = check.portal
      const target = scenes[portal.targetScene]
      const teleport = () => {
        const spawn = freeCellNear(get().tokens, target, portal.spawn, tokenId)
        set((s) => ({ arrivals: { ...s.arrivals, [tokenId]: performance.now() }, walks: { ...s.walks, [tokenId]: [] } }))
        changeToken(tokenId, { sceneId: target.id, pos: spawn }, { arrived: true })
      }

      // Só quem é DONO do token (e está olhando por ele) vê a transição.
      const iAmThisToken = viewer.kind === 'player' && token.ownerId === viewer.playerId
      if (iAmThisToken) {
        setTimeout(() => {
          set({ fade: 'out' })
          setTimeout(() => {
            teleport() // tela preta: a cena troca aqui
            set({ fade: 'in' })
            setTimeout(() => set({ fade: 'idle' }), FADE_MS)
          }, FADE_MS)
        }, walkMs)
      } else {
        // Para todo o resto (Mestre, outros jogadores) o token só some pela porta.
        setTimeout(teleport, walkMs)
        if (viewer.kind === 'gm') setTimeout(() => toast(`${token.name} entrou em: ${target.name}`), walkMs)
      }
      return true
    },
  }
})

/** Cena que ESTE cliente renderiza. É aqui que mora o "phasing". */
export function useViewSceneId() {
  return useGame((s) => {
    if (s.viewer.kind === 'gm') return s.gmSceneId
    return playerToken(s.tokens, s.viewer.playerId)?.sceneId ?? START_SCENE
  })
}

/** Jogador não vê token escondido (a não ser o próprio). */
export function visibleTo(viewer: Viewer, t: Token) {
  return viewer.kind === 'gm' || !t.hidden || t.ownerId === viewer.playerId
}

export const FADE_DURATION = FADE_MS


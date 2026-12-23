import { fightSheetFor, sitSheetFor, walkSheetFor } from '../data/characters'
import { key, samePos } from '../lib/grid'
import { visibleCells } from '../lib/vision'
import { screen2D } from '../lib/labels'
import { actorScaleOf, canControl, checkMove, combatStatus, doorStatus, metersPerCell, onRoof, pathMeters, reachableCells, walkSpeedFor, type MoveCheck } from '../lib/rules'
import { playerToken, useGame, visibleTo } from '../store/useGame'
import type { GridPos, Scene } from '../types'
import { ambient, drawWorld, positionOnPath, prepare, T, type Actor, type Position, type Preview } from './board.mjs'

type Gesture = { start: GridPos; offset: GridPos; id?: string; moved: boolean; ruler?: GridPos; area?: GridPos; grab?: GridPos; locked?: boolean }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const distance = (a: GridPos, b: GridPos) => Math.hypot(a.x - b.x, a.y - b.y)
const state = useGame.getState
type Dir = 'down' | 'left' | 'right' | 'up'
const facing = new Map<string, { left?: boolean; dir: Dir }>() // para onde cada boneco olhava quando parou
/** Para onde o boneco está virado agora (usado ao sentar onde ele está). */
export const facingOf = (id: string): Dir | undefined => facing.get(id)?.dir
/** Mapa principal aberto agora: converte um ponto da tela (clientX/Y) numa casa do mapa. Usado ao soltar algo arrastado do acervo. */
let dropCell: ((x: number, y: number) => { sceneId: string; pos: GridPos } | null) | null = null
export const cellAtClient = (x: number, y: number) => dropCell?.(x, y) ?? null
const sizeOf = (t: { size?: number }) => t.size ?? 1
const dirOf = (p: Position): Dir =>
  Math.abs(p.dy ?? 0) > Math.abs(p.dx ?? 0) ? ((p.dy ?? 0) > 0 ? 'down' : 'up') : (p.dx ?? 0) < 0 ? 'left' : 'right'
const KEYS: Record<string, [number, number]> = {
  w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0],
  arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0],
}

/** All input and labels use the same grid transform, in CSS pixels, regardless of DPR. */
/**
 * Monta o mapa num <canvas>. Com `peek`, é só uma janelinha para espiar outro mapa
 * (olhar pela janela/porta): centralizada nesse ponto, sem controles nem rótulos.
 */
export function mountBoard(canvas: HTMLCanvasElement, scene: Scene, image: HTMLImageElement, options: { peek?: GridPos } = {}) {
  const peek = options.peek
  const ctx = canvas.getContext('2d')!
  const cache = prepare(scene, image, (width, height) => Object.assign(document.createElement('canvas'), { width, height }))
  const bodyScale = actorScaleOf(scene)
  const walkSpeed = walkSpeedFor(scene)
  const unit = metersPerCell(scene)
  // Não há ganho de informação ampliando um pixel de fundo 10× ou 20×.
  // Usa o tamanho real da arte recortada para um limite de zoom confortável.
  const artMax = scene.art
    ? Math.min(96, 180 / (bodyScale * 64 / 48), 2.6 * Math.min((scene.art.pixels?.[0] ?? 1536) * scene.art.crop[2] / scene.width,
      (scene.art.pixels?.[1] ?? 1024) * scene.art.crop[3] / scene.depth))
    : 154
  const walks = new Map<string, { path: GridPos[]; start: number }>()
  const portraits = new Map<string, HTMLImageElement>()
  const pointers = new Map<number, GridPos>()
  const sheets = new Map<string, HTMLImageElement>() // folhas de caminhada (4 direções)
  const held = new Set<string>() // teclas de andar seguradas (WASD / setas)
  const sitting = new Map<string, { k: string; start: number }>() // quando cada um sentou (anima a sentada)
  const mountedAt = performance.now()
  let lastTap: { t: number; x: number; y: number } | undefined
  let keyWarned = false // aviso do combate: uma vez por tecla
  let climbPush: { k: string; start: number } | undefined // segurando contra uma parede de fora
  let tapKey: { id: string; t: number } | undefined // Mestre: quem estava selecionado antes do clique no vazio
  let keyTarget: string | null = state().menuTokenId // Mestre: último token que ele clicou
  const initial = state()
  const owner = initial.viewer.kind === 'player' ? playerToken(initial.tokens, initial.viewer.playerId) : null
  let actors: Actor[] = []
  let hover: GridPos | undefined, preview: Preview | undefined, gesture: Gesture | undefined
  let frame = 0, last = -Infinity, ratio = 1, scale = 1, left = 0, top = 0
  let width = 0, height = 0, chat = false
  let focus = initial.viewer.kind === 'gm' && initial.focus?.sceneId === scene.id ? initial.focus : null
  let pinch = 0
  const center = (pos: GridPos) => {
    left = width / 2 - (pos.x + .5) * scale
    top = height / 2 - (pos.y + .5) * scale
  }
  const screen = (p: GridPos) => ({ x: left + (p.x + .5) * scale, y: top + (p.y + .5) * scale })
  const grid = (p: GridPos) => ({ x: Math.floor((p.x-left)/scale), y: Math.floor((p.y-top)/scale) })
  const local = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX-r.left, y: e.clientY-r.top }
  }
  const bound = () => {
    left = clamp(left, width/2-scene.width*scale, width/2)
    top = clamp(top, height/2-scene.depth*scale, height/2)
  }
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    chat = !peek && state().chatOpen && w >= 700
    width = Math.max(1, w - (chat ? 344 : 0))
    height = Math.max(1, h)
    ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    const fit = peek ? 60 : Math.min((width-(w < 700 ? 8 : 70))/(scene.width+1), (height-115)/(scene.depth+2))
    const preferred = (scene.indoor ? 76 : 72) / (bodyScale * 64 / 48)
    scale = peek ? Math.min(artMax, preferred * 1.25) : scene.art ? initial.viewer.kind === 'gm' ? clamp(fit, 5, artMax) : clamp(fit, Math.min(preferred, artMax), artMax)
      : clamp(fit, scene.indoor ? 26 : 44, scene.indoor ? 108 : 76)
    const middle = { x: (scene.width-1)/2, y: (scene.depth-1)/2 }
    const start = owner?.pos ?? middle
    const active = owner && state().tokens[owner.id]
    center(scene.art && initial.viewer.kind === 'gm' ? middle : scene.indoor && scale <= fit ? middle : active?.pos ?? start)
    if (scene.indoor && scale <= fit) top += scale*.5 + (w >= 700 ? 25 : 0)
    if (focus) center(focus.pos)
    if (peek) center(peek)
    bound()
  }
  const zoom = (p: GridPos, factor: number) => {
    const next = clamp(scale*factor, scene.art ? 4 : 14, artMax)
    left = p.x - (p.x-left)*next/scale
    top = p.y - (p.y-top)*next/scale
    scale = next
    bound()
  }
  const observe = new ResizeObserver(resize)
  observe.observe(canvas)
  resize()
  // Ignore old paths on mount. Subscribe only to new moves, including remote ones.
  const unsubscribe = useGame.subscribe((s, prev) => {
    if (s.walks !== prev.walks) for (const [id, path] of Object.entries(s.walks)) {
      if (path === prev.walks[id]) continue
      if (path.length > 1 && s.tokens[id]?.sceneId === scene.id) walks.set(id, { path, start: performance.now() })
      else walks.delete(id)
    }
    if (s.focus !== prev.focus && s.focus?.sceneId === scene.id) {
      focus = s.focus
      center(s.focus.pos)
      bound()
    }
    if (s.tool !== prev.tool) gesture = preview = undefined
    if (s.menuTokenId && s.menuTokenId !== prev.menuTokenId) keyTarget = s.menuTokenId
  })
  const draw = (time: number) => {
    frame = requestAnimationFrame(draw)
    const s = state()
    if (time-last < (s.hiQuality ? 16 : 32)) return
    last = time
    if (!peek && chat !== (s.chatOpen && canvas.clientWidth >= 700)) resize()
    const sight = peek ? undefined : sightNow(s, time)
    actors = []
    for (const token of Object.values(s.tokens)) {
      if (token.sceneId !== scene.id || !visibleTo(s.viewer,token)) continue
      // névoa: só aparece quem o seu personagem enxerga
      if (sight && token.ownerId !== (s.viewer.kind === 'player' ? s.viewer.playerId : '') && !sight.has(key(token.pos))) continue
      const walk = walks.get(token.id)
      let pos: Position = walk ? positionOnPath(walk.path, time-walk.start, walkSpeed) : token.pos
      if (walk && !pos.moving) walks.delete(token.id)
      const seat = !walk && token.id !== gesture?.id ? token.seat : undefined
      if (seat) {
        // sentado: desliza do lugar onde parou até a cadeira e dobra as pernas
        const k = `${token.pos.x},${token.pos.y}>${seat.x},${seat.y}`
        let sit = sitting.get(token.id)
        if (sit?.k !== k) sitting.set(token.id, sit = { k, start: time - mountedAt < 600 ? -1e9 : time })
        const e = Math.min(1, (time - sit.start) / 340), ease = 1 - (1 - e) * (1 - e)
        pos = { x: token.pos.x + (seat.x - token.pos.x) * ease, y: token.pos.y + (seat.y - token.pos.y) * ease,
          dir: seat.dir, left: seat.dir === 'left' ? true : seat.dir === 'right' ? false : facing.get(token.id)?.left, seated: ease }
        facing.set(token.id, { left: pos.left, dir: seat.dir })
      } else sitting.delete(token.id)
      // parado: NPCs passeiam um pouco e olham em volta (só na tela)
      if (!seat && !pos.moving && token.id !== gesture?.id && token.id !== s.menuTokenId && !combatStatus(s.combat, token).inCombat) {
        const a = ambient(token, time)
        pos = { ...pos, x: pos.x + a.dx, y: pos.y + a.dy, moving: a.moving, left: a.left, stroll: a.stroll }
      }
      const was = facing.get(token.id)
      if (pos.moving && !pos.stroll) {
        const dir = dirOf(pos)
        facing.set(token.id, { left: pos.left ?? was?.left, dir })
        pos = { ...pos, dir, left: pos.left ?? was?.left }
      } else if (was && !seat) pos = { ...pos, dir: was.dir, left: pos.left ?? was.left }
      if (walk && token.id === owner?.id && !gesture) {
        const p = screen(pos)
        // celular: a câmera segue mais cedo (tela pequena e as setas ocupam o canto de baixo)
        const narrow = width < 700
        const mx = narrow ? width * .3 : 80, mb = narrow ? height * .32 : 80
        const headroom = Math.min(height * .45, Math.max(narrow ? height * .3 : 105, bodyScale * 64 / 48 * scale + 24))
        if (p.x < mx || p.x > width-mx || p.y < headroom || p.y > height-mb) {
          left += p.x < mx ? mx-p.x : Math.min(0,width-mx-p.x)
          top += p.y < headroom ? headroom-p.y : Math.min(0,height-mb-p.y)
          bound()
        }
      }
      let portrait = portraits.get(token.id)
      if (token.image && portrait?.getAttribute('src') !== token.image) {
        portrait = new Image()
        portrait.src = token.image
        portraits.set(token.id, portrait)
      }
      const sheetUrl = walkSheetFor(token.image)
      let sheet = sheetUrl ? sheets.get(sheetUrl) : undefined
      if (sheetUrl && !sheet) {
        sheet = new Image()
        sheet.src = sheetUrl
        sheets.set(sheetUrl, sheet)
      }
      const load = (url?: string) => {
        if (!url) return undefined
        let img = sheets.get(url)
        if (!img) { img = new Image(); img.src = url; sheets.set(url, img) }
        return img
      }
      const sitSheet = load(token.seat ? sitSheetFor(token.image) : undefined)
      // em combate (e parado), fica na pose de luta
      const fighting = !token.seat && combatStatus(s.combat, token).inCombat
      const fightSheet = load(fighting ? fightSheetFor(token.image) : undefined)
      // folha gerada da folha de sprites enviada pela pessoa (vence as folhas antigas)
      const combo = load(token.sheet)
      actors.push({ token, pos, portrait, sheet, sitSheet, fightSheet, combo, comboCols: token.sheetCols, fighting })
    }
    if (peek) {
      ctx.resetTransform()
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.setTransform(ratio*scale/T,0,0,ratio*scale/T,left*ratio,top*ratio)
      drawWorld(ctx, scene, cache, image, s, actors, time)
      return
    }
    stepWithKeys()
    const reach = reachNow(s)
    screen2D.clear()
    for (const {token,pos} of actors) {
      const p = screen(pos)
      if (scale * bodyScale >= 37 || token.ownerId || token.id === s.menuTokenId || (hover && samePos(token.pos,hover)))
        screen2D.set('token:'+token.id, {x:p.x, y:p.y-(bodyScale*sizeOf(token)*64/48*(1-.2*(pos.seated ?? 0))-.375)*scale-12})
    }
    spreadLabels()
    for (const portal of scene.portals) {
      if (portal.ghost) continue
      if (sight && !sight.has(key(portal.at))) continue
      if (portal.local && scale < 13) continue
      const p = screen(portal.at)
      screen2D.set('portal:'+portal.id, {x:clamp(p.x, 64, width-64), y:p.y+.39*scale+8})
      if (p.x < 0 || p.x > width) screen2D.delete('portal:'+portal.id)
    }
    if (s.areaDraft?.sceneId === scene.id) {
      const p = screen(s.areaDraft.to)
      screen2D.set('area:draft', { x: p.x, y: p.y - 26 })
    }
    if (s.ruler?.sceneId === scene.id) {
      const p = screen(s.ruler.to)
      screen2D.set('ruler:end',{ x:p.x, y:p.y-24 })
    }
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.setTransform(ratio*scale/T,0,0,ratio*scale/T,left*ratio,top*ratio)
    drawWorld(ctx, scene, cache, image, s, actors, time, hover, preview, reach, sight)
  }
  frame = requestAnimationFrame(draw)
  /** Nomes de tokens lado a lado não se sobrepõem: os que encostam sobem um degrau. */
  const spreadLabels = () => {
    const placed: { x: number; y: number }[] = []
    const list = [...screen2D].filter(([k]) => k.startsWith('token:')).sort((a, b) => a[1].x - b[1].x || a[1].y - b[1].y)
    for (const [k, p] of list) {
      let y = p.y
      for (let tries = 0; tries < 6 && placed.some((q) => Math.abs(q.x - p.x) < 78 && Math.abs(q.y - y) < 15); tries++) y -= 15
      placed.push({ x: p.x, y })
      if (y !== p.y) screen2D.set(k, { x: p.x, y })
    }
  }
  /** Visão do jogador (névoa ligada): casas que o personagem dele enxerga agora. */
  let sightCache: { k: string; set?: Set<string> } = { k: '' }
  const sightNow = (s: ReturnType<typeof state>, time: number) => {
    if (!s.fog || s.viewer.kind !== 'player') return undefined
    const me = playerToken(s.tokens, s.viewer.playerId)
    if (!me || me.sceneId !== scene.id) return undefined
    // enquanto anda, a visão acompanha a casa onde o boneco está agora
    const w = walks.get(me.id)
    const at = w ? positionOnPath(w.path, time - w.start, walkSpeed) : me.pos
    const cell = { x: Math.round(at.x), y: Math.round(at.y) }
    const k = `${cell.x},${cell.y}|${s.night}|${JSON.stringify(s.doors)}`
    if (sightCache.k !== k) sightCache = { k, set: visibleCells(scene, cell, s.night, s.doors) }
    return sightCache.set
  }
  /** Combate: casas que o personagem da vez ainda alcança (só para quem pode movê-lo). */
  let reachCache: { tokens: unknown; combat: unknown; doors?: unknown; set?: Set<string> } = { tokens: null, combat: null }
  const reachNow = (s: ReturnType<typeof state>) => {
    const c = s.combat
    if (!c || c.sceneId !== scene.id) return undefined
    const cur = s.tokens[c.order[c.turn]]
    if (!cur || cur.sceneId !== scene.id || !canControl(s.viewer, cur) || walks.has(cur.id)) return undefined
    if (reachCache.tokens !== s.tokens || reachCache.combat !== c || reachCache.doors !== s.doors) {
      const steps = Math.floor(combatStatus(c, cur).left / unit + 1e-6)
      reachCache = { tokens: s.tokens, combat: c, doors: s.doors, set: reachableCells(scene, s.tokens, cur.id, steps, s.viewer.kind === 'gm' ? undefined : s.doors) }
    }
    return reachCache.set
  }
  /** Regras do combate em cima do caminho (para a prévia ficar vermelha quando não dá). */
  const withCombat = (check: MoveCheck, id: string): MoveCheck => {
    const s = state(), t = s.tokens[id]
    if (check.ok && check.portal && s.viewer.kind !== 'gm' && doorStatus(scene, check.portal, s.tokens, s.doors).blocked)
      return { ok: false, reason: 'porta fechada' }
    const st = combatStatus(s.combat, t)
    if (!check.ok || !st.inCombat) return check
    if (!st.myTurn) return s.viewer.kind === 'gm' ? check : { ok: false, reason: 'não é a sua vez' }
    return pathMeters(check.path, scene) > st.left + 1e-6 ? { ok: false, reason: 'movimento insuficiente' } : check
  }
  /** Token que o teclado controla: o do jogador; para o Mestre, o selecionado. */
  const keyToken = () => {
    const s = state()
    const t = s.viewer.kind === 'player' ? playerToken(s.tokens, s.viewer.playerId) : keyTarget ? s.tokens[keyTarget] : null
    return t && t.sceneId === scene.id && canControl(s.viewer, t) && !t.locked ? t : null
  }
  /** Segurando WASD/setas: anda uma casa por vez, enquanto a tecla estiver apertada. */
  const stepWithKeys = () => {
    if (!held.size) return
    const s = state()
    if (!s.started || s.fade !== 'idle') return
    const t = keyToken()
    if (!t || walks.has(t.id)) return
    const st = combatStatus(s.combat, t)
    // combate: pelo teclado, só anda quem está na vez, e só até acabar o deslocamento
    // (o Mestre ainda pode arrastar qualquer um com o mouse para reposicionar)
    if (st.inCombat && (!st.myTurn || st.left < unit - 1e-6)) {
      if (!keyWarned) {
        keyWarned = true
        useGame.setState({ toast: !st.myTurn ? 'Combate: não é a vez dele' : 'Combate: o movimento deste turno acabou' })
      }
      return
    }
    let dx = 0, dy = 0
    for (const k of held) { const d = KEYS[k]; if (d) { dx += d[0]; dy += d[1] } }
    dx = Math.sign(dx); dy = Math.sign(dy)
    if (!dx && !dy) return
    const tries: GridPos[] = [{ x: t.pos.x + dx, y: t.pos.y + dy }]
    if (dx && dy) tries.push({ x: t.pos.x + dx, y: t.pos.y }, { x: t.pos.x, y: t.pos.y + dy }) // diagonal travada: tenta reto
    for (const to of tries) {
      if (checkMove(s.tokens, scene, t.id, to, s.viewer.kind === 'gm' ? undefined : s.doors).ok) {
        // subir numa casa/prédio: precisa "empurrar" a parede um pouquinho (esbarrar não escala)
        if (onRoof(scene, to) && !onRoof(scene, t.pos)) {
          const k = key(to), now = performance.now()
          if (climbPush?.k !== k) climbPush = { k, start: now }
          if (now - climbPush.start < 650) break
          climbPush = undefined
        }
        s.moveToken(t.id, to)
        return
      }
    }
    // bateu na parede: pelo menos vira para o lado
    facing.set(t.id, { left: dx ? dx < 0 : facing.get(t.id)?.left, dir: dirOf({ x: 0, y: 0, dx, dy }) })
  }
  const hit = (point: GridPos) => actors.slice().reverse().find(a => {
    const p = screen(a.pos), k = bodyScale*sizeOf(a.token)
    return Math.abs(point.x-p.x)<scale*.52*Math.max(k,.6) && point.y>=p.y-(k*64/48-.32)*scale && point.y<=p.y+.44*scale
  })
  const down = (e: PointerEvent) => {
    const s = state()
    if (!s.started || s.fade !== 'idle' || (e.button !== 0 && e.button !== 2)) return
    const start = local(e)
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,start)
    if (pointers.size>1) {
      const [a,b] = pointers.values()
      pinch = distance(a,b)
      gesture = preview = undefined
      return
    }
    const at = grid(start)
    if (s.placing?.length && !e.button) {
      s.placeAt(scene.id, { x: clamp(at.x, 0, scene.width - 1), y: clamp(at.y, 0, scene.depth - 1) })
      pointers.delete(e.pointerId)
      return
    }
    if (s.tool === 'ping' && !e.button) {
      s.ping(scene.id,(start.x-left)/scale-scene.width/2,(start.y-top)/scale-scene.depth/2)
      return
    }
    if (s.tool === 'area' && !e.button) {
      const from = { x: clamp(at.x, 0, scene.width - 1), y: clamp(at.y, 0, scene.depth - 1) }
      gesture = { start, offset: { x: left, y: top }, moved: false, area: from }
      useGame.setState({ areaDraft: { sceneId: scene.id, shape: s.areaShape, from, to: from } })
      return
    }
    const ruler = s.tool === 'ruler' && !e.button ? at : undefined
    const actor = !e.button && !ruler ? hit(start) : undefined
    const token = actor?.token
    const feet = actor && screen(actor.pos)
    gesture = { start, offset:{ x:left,y:top }, moved:false, id:token?.id, ruler, locked: !!token?.locked,
      grab: feet && { x: start.x-feet.x, y: start.y-feet.y } }
    if (ruler) s.setRuler({sceneId:scene.id,from:ruler,to:ruler})
    if (!token) {
      const kt = keyToken()
      if (kt) tapKey = { id: kt.id, t: performance.now() }
      s.openMenu(null); keyTarget = null
    }
  }
  const move = (e: PointerEvent) => {
    const p = local(e), s = state()
    hover = grid(p)
    canvas.style.cursor = s.placing?.length || s.tool !== 'move' ? 'crosshair' : gesture ? 'grabbing' : hit(p) ? (hit(p)!.token.locked ? 'pointer' : 'grab') : 'default'
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId,p)
    if (pointers.size>=2) {
      const [a,b] = pointers.values()
      const d = distance(a,b)
      if (pinch && d) zoom({x:(a.x+b.x)/2,y:(a.y+b.y)/2},d/pinch)
      pinch = d
      return
    }
    if (!gesture) return
    if (distance(p,gesture.start)>=5) gesture.moved=true
    if (!gesture.moved) return
    const {ruler,start,offset,area,grab,locked} = gesture
    const id = locked ? undefined : gesture.id // travado: arrastar move o mapa
    if (area) useGame.setState({ areaDraft: { sceneId: scene.id, shape: s.areaShape, from: area, to: { x: clamp(hover.x, 0, scene.width - 1), y: clamp(hover.y, 0, scene.depth - 1) } } })
    else if (ruler) s.setRuler({sceneId:scene.id,from:ruler,to:hover})
    else if (id) {
      const t = s.tokens[id]
      const target = grab ? grid({x:p.x-grab.x,y:p.y-grab.y}) : hover
      if (t?.sceneId === scene.id && canControl(s.viewer,t) && !walks.has(id) && (!preview || !samePos(preview.to,target)))
        preview = {id,to:target,check:withCombat(checkMove(s.tokens,scene,id,target,s.viewer.kind === 'gm' ? undefined : s.doors),id)}
    } else {
      left = offset.x+p.x-start.x
      top = offset.y+p.y-start.y
      bound()
    }
  }
  const end = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    const s = state(), id = gesture?.id
    if (gesture?.area) {
      const d = s.areaDraft
      if (e.type === 'pointerup' && d && (!samePos(d.from, d.to) || d.shape === 'rect')) s.addArea(d)
      useGame.setState({ areaDraft: null })
      gesture = undefined
      return
    }
    // dois cliques/toques num lugar: o seu personagem anda até lá e senta (cadeira, banco, sofá, chão)
    if (e.type === 'pointerup' && gesture && !id && !gesture.ruler && !gesture.moved && s.tool === 'move' && !s.placing?.length) {
      const p = local(e), now = performance.now()
      if (lastTap && now - lastTap.t < 420 && distance(p, lastTap) < 26) {
        lastTap = undefined
        const t = keyToken() ?? (tapKey && now - tapKey.t < 1500 ? s.tokens[tapKey.id] : undefined)
        const cell = grid(p)
        if (t && t.sceneId === scene.id && canControl(s.viewer, t) && !walks.has(t.id))
          s.sit(t.id, { x: clamp(cell.x, 0, scene.width - 1), y: clamp(cell.y, 0, scene.depth - 1) })
        else if (!t && s.viewer.kind === 'gm')
          useGame.setState({ toast: 'Clique num personagem e depois dê dois cliques onde ele deve sentar.' })
      } else lastTap = { t: now, x: p.x, y: p.y }
    }
    if (e.type === 'pointerup' && id && s.tokens[id]?.sceneId === scene.id && visibleTo(s.viewer,s.tokens[id])) {
      const p = local(e), t = s.tokens[id]
      const grab = gesture?.grab
      const target = grab ? grid({x:p.x-grab.x,y:p.y-grab.y}) : grid(p)
      if (!gesture!.moved && distance(p,gesture!.start)<5) s.openMenu(id)
      else if (canControl(s.viewer,t) && !t.locked && !walks.has(id) && !samePos(target,t.pos) && !scene.portals.some(portal=>!portal.local&&samePos(portal.at,t.pos)))
        s.moveToken(id,target)
    }
    gesture = preview = hover = undefined
    canvas.style.cursor = 'default'
  }
  const events = new AbortController()
  const opts = {signal:events.signal}
  if (!peek) {
  canvas.addEventListener('pointerdown',down,opts)
  canvas.addEventListener('pointermove',move,opts)
  for (const event of ['pointerup','pointercancel','lostpointercapture'] as const)
    canvas.addEventListener(event,end,opts)
  canvas.addEventListener('pointerleave',()=>{hover=undefined},opts)
  const typing = (e: KeyboardEvent) => !!(e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase()
    if (!KEYS[k] || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return
    if (k.startsWith('arrow')) e.preventDefault()
    held.add(k)
  }, opts)
  window.addEventListener('keyup', e => { held.delete(e.key.toLowerCase()); keyWarned = false; climbPush = undefined }, opts)
  window.addEventListener('blur', () => held.clear(), opts)
  }
  if (!peek) dropCell = (x, y) => {
    const r = canvas.getBoundingClientRect()
    if (x < r.left || y < r.top || x > r.left + width || y > r.bottom) return null
    const c = grid({ x: x - r.left, y: y - r.top })
    if (c.x < 0 || c.y < 0 || c.x >= scene.width || c.y >= scene.depth) return null
    return { sceneId: scene.id, pos: c }
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts)
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(local(e),Math.exp(-e.deltaY*.0015))
  },{...opts,passive:false})
  const debug = window as unknown as Record<string,unknown>
  if (!peek && location.search.includes('debug')) debug.__vtt = {
    game: useGame, checkMove, SCENES: state().scenes,
    screenOf: (_sceneId:string,p:GridPos) => {
      const a=screen(p), r=canvas.getBoundingClientRect()
      return {x:a.x+r.left,y:a.y+r.top}
    },
  }
  return () => {
    events.abort()
    cancelAnimationFrame(frame)
    unsubscribe()
    observe.disconnect()
    if (!peek) { screen2D.clear(); dropCell = null }
    cache.layer.width = 0
    if (!peek && location.search.includes('debug')) delete debug.__vtt
  }
}


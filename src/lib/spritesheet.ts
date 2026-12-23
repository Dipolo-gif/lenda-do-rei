/**
 * Folha de sprites → boneco animado, tudo no navegador.
 *
 * Formato aceito (o mesmo das folhas que o Mestre manda):
 *   4 linhas = frente, esquerda, direita, costas
 *   5 colunas = passo, parado, passo, sentado, luta   (completo)
 *   ou 3 colunas = passo, parado, passo                (só andar, estilo RPG Maker)
 * Fundo transparente ou de uma cor só (branco, verde…): o fundo é tirado sozinho.
 *
 * Resultado: uma folha única com quadros de 160 px de altura (corpo ~144 px, pés a 4 px
 * do fundo), todos na mesma escala, e o retrato (parado de frente).
 */
export type MadeSheet = { portrait: string; sheet: string; sheetCols: 3 | 5 }

const FRAME_H = 160
const FOOT = 4
const BODY = 144

type Box = { x0: number; y0: number; x1: number; y1: number }

async function loadImage(file: Blob) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** Fundo de uma cor só: apaga tudo o que está ligado às bordas e tem a cor do fundo. */
function removeBackground(px: Uint8ClampedArray, W: number, H: number) {
  const at = (x: number, y: number) => (y * W + x) * 4
  const corners = [at(0, 0), at(W - 1, 0), at(0, H - 1), at(W - 1, H - 1)]
  if (corners.some((i) => px[i + 3] < 200)) return // já tem transparência
  const bg = [0, 1, 2].map((k) => corners.reduce((s, i) => s + px[i + k], 0) / 4)
  const dist = (i: number) => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2])
  const TOL = 48
  const seen = new Uint8Array(W * H)
  const stack: number[] = []
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x)
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1)
  while (stack.length) {
    const p = stack.pop()!
    if (seen[p]) continue
    seen[p] = 1
    const i = p * 4
    const d = dist(i)
    if (d > TOL * 1.6) continue
    // borda suave: perto da cor do fundo some de vez; um pouco diferente fica meio transparente
    px[i + 3] = d <= TOL ? 0 : Math.min(px[i + 3], Math.round(((d - TOL) / (TOL * 0.6)) * 255))
    if (d > TOL) continue
    const x = p % W
    if (x > 0) stack.push(p - 1)
    if (x < W - 1) stack.push(p + 1)
    if (p >= W) stack.push(p - W)
    if (p < W * (H - 1)) stack.push(p + W)
  }
}

/** n faixas: corta no ponto mais vazio perto de cada divisão igual. null = não é uma grade. */
function cuts(profile: Uint32Array | number[], n: number, total: number, across: number): [number, number][] | null {
  const out = [0]
  const win = Math.round((total / n) * 0.3)
  for (let k = 1; k < n; k++) {
    const c = Math.round((total * k) / n)
    let best = c
    for (let i = Math.max(0, c - win); i < Math.min(total, c + win); i++) if (profile[i] < profile[best]) best = i
    if (profile[best] > across * 0.02) return null // a "divisão" passa por cima de um boneco
    out.push(best)
  }
  out.push(total)
  return out.slice(0, -1).map((v, i) => [v, out[i + 1]])
}

export async function makeSheet(file: Blob): Promise<MadeSheet | null> {
  const img = await loadImage(file)
  const s = Math.min(1, 2000 / img.naturalWidth)
  const W = Math.round(img.naturalWidth * s)
  const H = Math.round(img.naturalHeight * s)
  if (W < 150 || H < 150) return null
  const src = canvas(W, H)
  const ctx = src.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, W, H)
  const data = ctx.getImageData(0, 0, W, H)
  const px = data.data
  removeBackground(px, W, H)
  for (let i = 3; i < px.length; i += 4) if (px[i] < 24) px[i] = 0 // névoa de alfa do fundo
  ctx.putImageData(data, 0, 0)
  const solid = (x: number, y: number) => px[(y * W + x) * 4 + 3] > 40

  // linhas (as 4 direções)
  const rowProf = new Uint32Array(H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) rowProf[y]++
  const rows = cuts(rowProf, 4, H, W)
  if (!rows) return null

  // colunas: 5 (completo) ou 3 (só andar)
  let grid: Box[][] | null = null
  let cols: 3 | 5 = 5
  for (const n of [5, 3] as const) {
    const g: Box[][] = []
    for (const [y0, y1] of rows) {
      const prof = new Uint32Array(W)
      for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) if (solid(x, y)) prof[x]++
      const cs = cuts(prof, n, W, y1 - y0)
      if (!cs) break
      const line: Box[] = []
      for (const [x0, x1] of cs) {
        const b = cellBox(px, W, x0, x1, y0, y1)
        if (!b || !singleFigure(px, W, b)) break
        line.push(b)
      }
      if (line.length !== n) break
      g.push(line)
    }
    if (g.length === 4) {
      grid = g
      cols = n
      break
    }
  }
  if (!grid) return null

  const h = (b: Box) => b.y1 - b.y0
  const w = (b: Box) => b.x1 - b.x0
  const walk = grid.flatMap((r) => r.slice(0, 3))
  const k = Math.min(BODY / h(grid[0][1]), 150 / Math.max(...walk.map(h)))
  const all = grid.flat()
  const fw = Math.max(96, Math.ceil((Math.max(...all.map(w)) * k + 8) / 8) * 8)

  const encode = (c: HTMLCanvasElement, max: number) => {
    for (const q of [0.9, 0.8, 0.7]) {
      const url = c.toDataURL('image/webp', q)
      if (url.length <= max) return url
    }
    return null
  }
  // folha: 4 linhas × (5 ou 3) quadros, todos na mesma escala, pés no mesmo lugar
  const draw = (frameH: number) => {
    const kk = (k * frameH) / FRAME_H
    const fww = Math.round((fw * frameH) / FRAME_H)
    const out = canvas(fww * cols, frameH * 4)
    const o = out.getContext('2d')!
    o.imageSmoothingEnabled = true
    o.imageSmoothingQuality = 'high'
    grid!.forEach((line, r) =>
      line.forEach((b, c) => {
        const dw = w(b) * kk
        const dh = Math.min(h(b) * kk, frameH - 2)
        o.drawImage(src, b.x0, b.y0, w(b), h(b), c * fww + (fww - dw) / 2, r * frameH + frameH - (FOOT * frameH) / FRAME_H - dh, dw, dh)
      }),
    )
    return out
  }
  // cabe no banco (cada personagem é um documento de até 1 MB): se ficar pesada, diminui
  const sheet = encode(draw(FRAME_H), 640_000) ?? encode(draw(128), 640_000)
  if (!sheet) return null

  // retrato: parado de frente
  const f = grid[0][1]
  const ph = 360
  const pw = Math.round((w(f) * ph) / h(f))
  const pc = canvas(pw, ph)
  const p = pc.getContext('2d')!
  p.imageSmoothingQuality = 'high'
  p.drawImage(src, f.x0, f.y0, w(f), h(f), 0, 0, pw, ph)
  const portrait = encode(pc, 200_000) ?? pc.toDataURL('image/webp', 0.6)
  return { portrait, sheet, sheetCols: cols }
}

/** Caixa do desenho dentro da célula (pés = último pixel bem opaco). */
function cellBox(px: Uint8ClampedArray, W: number, x0: number, x1: number, y0: number, y1: number): Box | null {
  let bx0 = x1, bx1 = x0, by0 = y1, by1 = y0, foot = y0, count = 0
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const a = px[(y * W + x) * 4 + 3]
      if (!a) continue
      if (x < bx0) bx0 = x
      if (x > bx1) bx1 = x
      if (y < by0) by0 = y
      if (y > by1) by1 = y
      if (a > 100) {
        foot = Math.max(foot, y)
        count++
      }
    }
  if (count < (x1 - x0) * (y1 - y0) * 0.01) return null // célula vazia
  return { x0: bx0, y0: by0, x1: bx1 + 1, y1: foot + 1 }
}

/** Uma célula com dois bonecos lado a lado (outra grade, ex.: 8 personagens) não serve. */
function singleFigure(px: Uint8ClampedArray, W: number, b: Box) {
  const prof: number[] = []
  for (let x = b.x0; x < b.x1; x++) {
    let n = 0
    for (let y = b.y0; y < b.y1; y++) if (px[(y * W + x) * 4 + 3] > 40) n++
    prof.push(n)
  }
  const total = prof.reduce((s, v) => s + v, 0)
  let gap = 0
  let left = 0
  for (let i = 0; i < prof.length; i++) {
    left += prof[i]
    if (prof[i] === 0) gap++
    else {
      if (gap >= 8 && left > total * 0.2 && total - left > total * 0.2) return false
      gap = 0
    }
  }
  return true
}

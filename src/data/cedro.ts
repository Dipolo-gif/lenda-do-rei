import type { GridPos, Portal, Scene, Side } from '../types'
// Paredes internas das plantas HD, detectadas na própria arte (tools/walls): tapam a passagem e a visão.
import HOUSE_WALLS from './cedro-walls.json'
import { TERRAIN, lineCells } from './cedro-terrain'
import { INTERIORS } from './cedro-interiors'
import { EXPANSION_AREAS, EXPANSION_LINKS } from './cedro-expansion'

// Santa Vila do Cedro: as coordenadas da arte são convertidas à grade de
// jogo. Cada bairro é um mapa próprio; não é uma miniatura clicável.
type Point = [number, number]
type Rect = [number, number, number, number]
type Crop = [number, number, number, number]
type Draft = { scene: Scene; open: Set<string>; opaque: Set<string>; artW: number; artH: number; plan?: string }
const k = (p: GridPos) => p.x + ',' + p.y
const maps: Draft[] = []
// A grade é uma malha fina de colisão, não a altura de um personagem.
// Calibração por arte: nas plantas de interiores, a pessoa tem altura
// equivalente à de uma porta e fica maior que as cadeiras.
const ART_SCALE: Record<string, number> = {
  city: 1.8, center: 2.05, residential: 2.05, pastures: 1.85,
  forest: 1.75, 'academy-b': 2.05, 'academy-a': 2.15,
  extra: 2.65, interiors: 2.75,
}
function map(id: string, name: string, asset: string, width: number, depth: number, indoor = false,
  crop: Crop = [0, 0, 1, 1], artW = 768, artH = 512): Draft {
  const scene: Scene = { id, name, width, depth, indoor, margin: 0,
    ground: { kind: 'grass', a: '#3d4934', b: '#37452e', path: '#9b8766' },
    base: '#171b18', pieces: [], portals: [],
    art: { url: import.meta.env.BASE_URL + 'cedro/' + asset + '.webp?v=2', crop,
      pixels: [1536, 1024], actorScale: ART_SCALE[asset] ?? 1 } }
  const d = { scene, open: new Set<string>(), opaque: new Set<string>(), artW, artH }
  maps.push(d)
  return d
}
function cell(d: Draft, p: Point): GridPos {
  return { x: Math.max(0, Math.min(d.scene.width - 1, Math.floor(p[0] * d.scene.width / d.artW))),
    y: Math.max(0, Math.min(d.scene.depth - 1, Math.floor(p[1] * d.scene.depth / d.artH))) }
}
function apply(d: Draft, rect: Rect, open: boolean) {
  const a = cell(d, [rect[0], rect[1]]), b = cell(d, [rect[2], rect[3]])
  for (let y = a.y; y <= b.y; y++) for (let x = a.x; x <= b.x; x++) {
    if (open) d.open.add(k({ x, y })); else d.open.delete(k({ x, y }))
    // na rua, o que é sólido são prédios/estruturas: tapam a visão. Dentro de casa, sólido = móvel: não tapa.
    if (!open && !d.scene.indoor) d.opaque.add(k({ x, y }))
  }
}
const floor = (d: Draft, ...rects: Rect[]) => rects.forEach(r => apply(d, r, true))
const solid = (d: Draft, ...rects: Rect[]) => rects.forEach(r => apply(d, r, false))
function trail(d: Draft, points: Point[], radius: number) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]))
    for (let j = 0; j <= n; j++) {
      const t = j / Math.max(1, n), x = a[0] + t * (b[0] - a[0]), y = a[1] + t * (b[1] - a[1])
      floor(d, [x - radius, y - radius, x + radius, y + radius])
    }
  }
}
function nearest(d: Draft, p: Point, away = false): GridPos {
  const start = cell(d, p)
  for (let r = 0; r < Math.max(d.scene.width, d.scene.depth); r++)
    for (let y = start.y - r; y <= start.y + r; y++) for (let x = start.x - r; x <= start.x + r; x++) {
      if (Math.max(Math.abs(x - start.x), Math.abs(y - start.y)) !== r || !d.open.has(k({ x, y }))) continue
      if (d.scene.portals.some(v => v.at.x === x && v.at.y === y)) continue
      if (away && d.scene.portals.some(v => !v.local && Math.max(Math.abs(v.at.x - x), Math.abs(v.at.y - y)) < 2)) continue
      return { x, y }
    }
  throw Error('Sem piso navegável: ' + d.scene.id)
}
function join(a: Draft, ap: Point, labelA: string, b: Draft, bp: Point, labelB: string, door = false) {
  const atA = nearest(a, ap), atB = nearest(b, bp)
  const id = a.scene.id + '__' + b.scene.id
  const pa: Portal = { id: id + '_a', at: atA, label: labelA, targetScene: b.scene.id, spawn: atB, ...(door ? { doorKey: id } : {}) }
  const pb: Portal = { id: id + '_b', at: atB, label: labelB, targetScene: a.scene.id, spawn: atA, ...(door ? { doorKey: id } : {}) }
  a.scene.portals.push(pa); b.scene.portals.push(pb)
  pa.spawn = nearest(b, bp, true); pb.spawn = nearest(a, ap, true)
}
function light(d: Draft, p: Point) { d.scene.pieces.push({ kind: 'lamp', at: cell(d, p) }) }
function windowAt(d: Draft, p: Point, side: Side) {
  d.scene.pieces.push({ kind: 'wall', at: nearest(d, p), side, variant: 'window' })
}
// A parede é uma linha de células sólidas, com um vão de uma célula.
// A porta permanece no mesmo mapa e compartilha a lógica de tranca do VTT.
function wallLine(d: Draft, a: Point, b: Point) {
  const x = cell(d, a), y = cell(d, b)
  for (let j = Math.min(x.y, y.y); j <= Math.max(x.y, y.y); j++)
    for (let i = Math.min(x.x, y.x); i <= Math.max(x.x, y.x); i++) {
      d.open.delete(k({ x: i, y: j }))
      d.opaque.add(k({ x: i, y: j })) // parede tapa a visão
    }
}
function barrier(d: Draft, a: Point, b: Point, passage: Point, name: string) {
  const p = cell(d, passage)
  wallLine(d, a, b)
  d.open.add(k(p))
  const id = d.scene.id + '_porta_' + d.scene.portals.length
  d.scene.portals.push({ id, at: p, label: name, targetScene: d.scene.id, spawn: p, local: true })
}

const cidade = map('mapa_inicial', 'Vila do Cedro — cidade e arredores', 'city', 120, 80)
trail(cidade, [[294, 0], [294, 414], [280, 437], [248, 463], [215, 511]], 11)
trail(cidade, [[185, 280], [660, 280]], 11)
trail(cidade, [[294, 352], [180, 338], [135, 312], [45, 345]], 12)
trail(cidade, [[45, 345], [10, 382], [45, 450], [249, 460]], 12)
trail(cidade, [[95, 65], [190, 83], [294, 115]], 10)
trail(cidade, [[294, 210], [500, 210], [551, 177], [638, 133]], 9)
trail(cidade, [[500, 208], [510, 290], [490, 350], [490, 400]], 9)
trail(cidade, [[490, 350], [610, 350]], 9)
floor(cidade, [195, 265, 275, 281], [312, 205, 394, 281], [20, 406, 279, 445], [310, 402, 430, 442], [100, 273, 173, 334], [35, 265, 100, 334], [510, 282, 660, 295], [448, 360, 610, 380], [593, 110, 675, 145])
solid(cidade, [310, 222, 334, 238], [360, 225, 380, 250], [342, 230, 352, 241], [40, 372, 135, 406], [166, 345, 270, 397], [316, 369, 421, 405])
;([[295, 125], [295, 228], [295, 326], [293, 420], [507, 280], [638, 133]] as Point[]).forEach(p => light(cidade, p))

const centro = map('cedro_centro', 'Centro — praça e comércio', 'center', 108, 72)
floor(centro, [0, 132, 767, 177], [218, 134, 269, 512], [510, 134, 552, 512], [0, 261, 222, 292], [545, 248, 767, 288], [0, 345, 767, 384], [0, 446, 767, 511], [262, 180, 506, 330])
solid(centro, [300, 185, 338, 217], [426, 188, 481, 220], [301, 268, 345, 310], [430, 270, 480, 310], [364, 218, 414, 270], [90, 250, 120, 268], [620, 253, 664, 270], [260, 451, 281, 476], [525, 455, 557, 471])
;([[247, 151], [550, 151], [270, 370], [530, 374], [382, 330], [382, 180], [68, 468]] as Point[]).forEach(p => light(centro, p))
join(cidade, [350, 280], 'Centro e praça', centro, [250, 505], 'Cidade')

const bairro = map('cedro_bairro', 'Bairro residencial e cemitério', 'residential', 108, 72)
floor(bairro, [0, 133, 644, 163], [0, 244, 660, 270], [0, 353, 701, 390], [0, 466, 728, 512],
  [157, 140, 195, 395], [426, 144, 461, 385], [640, 158, 675, 384],
  [468, 166, 615, 264], [468, 286, 618, 366], [303, 43, 348, 136], [184, 109, 579, 138], [90, 112, 142, 150])
trail(bairro, [[650, 149], [659, 238], [653, 350], [714, 397], [716, 475]], 14)
solid(bairro, [482, 171, 527, 225], [473, 290, 496, 313], [587, 293, 615, 311])
;([[180, 154], [180, 260], [445, 151], [445, 380], [340, 480], [650, 260]] as Point[]).forEach(p => light(bairro, p))
join(cidade, [490, 350], 'Bairro residencial', bairro, [712, 490], 'Cidade')
join(centro, [760, 370], 'Bairro residencial', bairro, [18, 369], 'Centro')

const campo = map('cedro_fazendas', 'Zona rural — fazendas e pastos', 'pastures', 108, 72)
floor(campo, [113, 143, 631, 195], [117, 195, 628, 450], [24, 392, 180, 453], [98, 312, 149, 432], [638, 174, 761, 259], [638, 316, 754, 437], [610, 444, 720, 507])
trail(campo, [[744, 0], [734, 97], [733, 190], [716, 305], [710, 378], [665, 511]], 15)
trail(campo, [[735, 165], [615, 177], [365, 166], [223, 168], [143, 175], [111, 275], [107, 370], [217, 388], [358, 384], [490, 386], [625, 380], [711, 377]], 9)
solid(campo, [174, 90, 280, 139], [285, 97, 346, 139], [405, 67, 497, 136], [515, 93, 594, 134], [296, 196, 342, 242], [647, 243, 705, 304], [54, 374, 113, 408], [114, 262, 150, 293])
join(cidade, [145, 333], 'Fazendas e pastos', campo, [741, 170], 'Cidade')

const mata = map('cedro_mata', 'Mata do Cedro — lago e trilhas', 'forest', 108, 72)
trail(mata, [[75, 500], [50, 443], [50, 389], [29, 325], [22, 262], [44, 208], [83, 178], [139, 144], [176, 164], [208, 193], [267, 194], [318, 187], [378, 187], [422, 160], [453, 127], [470, 75], [460, 35]], 13)
trail(mata, [[58, 435], [194, 439], [318, 432], [431, 420], [533, 408], [675, 393]], 13)
trail(mata, [[208, 193], [181, 260], [193, 330], [194, 439]], 10)
trail(mata, [[378, 187], [435, 227], [486, 269], [530, 340], [533, 408]], 10)
trail(mata, [[470, 75], [555, 75], [632, 74]], 9)
floor(mata, [150, 230, 212, 283], [453, 241, 514, 298], [117, 113, 153, 145], [613, 64, 650, 94])
join(cidade, [294, 110], 'Mata e represa', mata, [75, 495], 'Cidade')
join(campo, [745, 22], 'Trilha da represa', mata, [670, 393], 'Zona rural')

const academia = map('cedro_academia', 'Centro de treinamento — terrenos', 'academy-b', 108, 72)
floor(academia, [0, 454, 767, 511], [258, 177, 318, 455], [55, 310, 270, 408], [63, 156, 260, 308], [305, 172, 700, 222], [320, 225, 432, 417], [442, 225, 730, 418], [560, 75, 640, 171])
trail(academia, [[290, 475], [290, 191], [488, 200], [590, 82]], 12)
solid(academia, [436, 239, 481, 277], [570, 245, 618, 285], [655, 244, 720, 282], [448, 321, 495, 355], [580, 328, 630, 363])
join(cidade, [638, 133], 'Centro de treinamento', academia, [290, 440], 'Cidade')
join(mata, [460, 35], 'Trilha da academia', academia, [700, 480], 'Mata')

const sede = map('cedro_sede', 'Academia — alojamento e salas de treino', 'academy-a', 96, 64, true)
sede.plan = 'sede'
floor(sede, [26, 40, 740, 448], [308, 438, 368, 476])
solid(sede, [245, 238, 436, 293], [62, 55, 111, 96], [180, 53, 222, 99], [284, 52, 315, 106], [502, 52, 549, 96], [663, 53, 692, 98], [48, 342, 98, 391], [210, 340, 265, 381], [485, 344, 535, 388], [658, 351, 696, 396])
// Alojamentos laterais e banheiros: paredes completas, abertura somente
// na porta, camas, armários e corredores de ligação.
for (const x of [147, 329, 552, 651]) wallLine(sede, [x, 40], [x, 143])
for (const y of [196, 253, 309]) wallLine(sede, [26, y], [110, y])
for (const [a,b,p,n] of [[145,196,175,1],[196,253,230,2],[253,309,285,3]]) {
  barrier(sede, [110, a], [110, b], [110, p], 'Alojamento ' + n)
  solid(sede, [32, a + 7, 59, b - 8], [77, a + 7, 94, a + 25])
}
for (const y of [225, 279, 313]) wallLine(sede, [660, y], [740, y])
barrier(sede, [660, 174], [660, 225], [660, 185], 'Alojamento 4')
barrier(sede, [660, 225], [660, 279], [660, 239], 'Alojamento 5')
solid(sede, [692, 184, 734, 214], [692, 238, 734, 269])
wallLine(sede, [552, 174], [635, 174]); wallLine(sede, [552, 235], [635, 235]); wallLine(sede, [552, 294], [635, 294])
wallLine(sede, [635, 174], [635, 294])
barrier(sede, [552, 174], [552, 235], [552, 224], 'Vestiário')
barrier(sede, [552, 235], [552, 294], [552, 278], 'Banheiros')
solid(sede, [571, 182, 628, 205], [571, 244, 628, 262], [480, 180, 512, 238])
wallLine(sede, [170, 315], [170, 448]); wallLine(sede, [304, 315], [304, 448])
wallLine(sede, [367, 315], [367, 448]); wallLine(sede, [660, 315], [660, 448])
// Portas internas: quartos/salas são acessíveis a partir dos corredores.
barrier(sede, [26, 143], [171, 143], [130, 143], 'Cozinha')
barrier(sede, [171, 143], [331, 143], [237, 143], 'Refeitório')
barrier(sede, [331, 143], [514, 143], [438, 143], 'Sala de treino')
barrier(sede, [514, 143], [652, 143], [600, 143], 'Depósito')
barrier(sede, [652, 143], [740, 143], [704, 143], 'Enfermaria')
barrier(sede, [26, 315], [181, 315], [120, 315], 'Sala de instrução')
barrier(sede, [181, 315], [301, 315], [245, 315], 'Sala de aula')
barrier(sede, [390, 315], [620, 315], [475, 315], 'Biblioteca')
barrier(sede, [620, 315], [740, 315], [668, 315], 'Acesso de serviço')
join(academia, [284, 190], 'Sede de treinamento', sede, [337, 466], 'Terrenos', true)
windowAt(sede, [62, 43], 'n'); windowAt(sede, [701, 43], 'n')

// Atlas adicional: doze plantas originais, cada qual um mapa independente.
// As casas ocupam 44 × 40 casas de jogo, incluindo quartos e corredores.
type Layout = { furn: Rect[]; walls?: [Point, Point, Point, string][]; closedWalls?: [Point, Point][]; windows?: Point[] }
const layouts: Layout[] = [
  { furn: [[51, 40, 84, 80], [118, 39, 131, 66], [143, 39, 152, 64], [200, 47, 231, 69], [58, 129, 95, 151], [67, 157, 90, 174], [104, 158, 119, 178], [176, 153, 204, 179], [166, 101, 232, 126]],
    walls: [[[113, 23], [113, 92], [113, 82], 'Quarto principal'], [[170, 23], [170, 92], [170, 82], 'Quarto de hóspedes'], [[113, 75], [170, 75], [138, 75], 'Banheiro'], [[152, 92], [152, 155], [152, 130], 'Cozinha'], [[113, 92], [113, 128], [113, 113], 'Sala de estar']],
    closedWalls: [[[20, 92], [113, 92]], [[170, 92], [233, 92]], [[152, 92], [170, 92]]],
    windows: [[67, 28], [207, 28], [23, 138], [232, 162]] },
  { furn: [[48, 31, 81, 68], [107, 25, 123, 50], [142, 40, 150, 52], [185, 36, 215, 62], [26, 83, 94, 112], [165, 82, 230, 103], [180, 104, 211, 123], [48, 135, 73, 161], [49, 169, 77, 187], [173, 147, 211, 182]],
    walls: [[[103, 18], [103, 78], [103, 70], 'Quarto principal'], [[162, 18], [162, 78], [162, 71], 'Quarto de hóspedes'], [[103, 61], [162, 61], [126, 61], 'Banheiro'], [[105, 78], [105, 124], [105, 115], 'Cozinha'], [[105, 124], [105, 190], [105, 145], 'Sala de estar'], [[151, 78], [151, 132], [151, 114], 'Escritório'], [[151, 132], [151, 190], [151, 157], 'Sala de jantar']],
    closedWalls: [[[23, 78], [103, 78]], [[162, 78], [233, 78]], [[23, 124], [105, 124]], [[151, 132], [233, 132]]],
    windows: [[65, 21], [204, 21], [24, 168], [232, 165]] },
  { furn: [[26, 36, 35, 91], [39, 24, 53, 62], [57, 46, 70, 62], [80, 42, 148, 65], [181, 38, 230, 67], [25, 143, 61, 178], [106, 82, 145, 113], [198, 146, 231, 177], [181, 108, 194, 137]],
    walls: [[[76, 23], [76, 131], [76, 75], 'Serviço'], [[175, 23], [175, 131], [175, 77], 'Despensa'], [[97, 131], [97, 192], [97, 146], 'Quarto esquerdo'], [[153, 131], [153, 192], [153, 146], 'Quarto direito']],
    closedWalls: [[[23, 100], [76, 100]], [[175, 100], [233, 100]], [[76, 131], [97, 131]], [[153, 131], [175, 131]]],
    windows: [[37, 25], [202, 25], [29, 157], [226, 157]] },
  { furn: [[35, 38, 68, 72], [109, 32, 132, 60], [184, 37, 219, 67], [37, 103, 75, 136], [38, 145, 94, 178], [192, 143, 220, 174]],
    walls: [[[105, 22], [105, 93], [105, 83], 'Quarto abandonado'], [[157, 22], [157, 93], [157, 83], 'Quarto dos fundos'], [[105, 72], [157, 72], [130, 72], 'Banheiro'], [[158, 94], [158, 145], [158, 133], 'Cozinha']],
    closedWalls: [[[23, 93], [105, 93]], [[157, 93], [233, 93]]],
    windows: [[64, 28], [204, 28], [22, 155]] },
  { furn: [[22, 46, 41, 149], [69, 75, 91, 151], [114, 75, 135, 151], [158, 75, 178, 135], [166, 171, 231, 190], [54, 34, 175, 53]], windows: [[66, 27], [155, 27]] },
  { furn: [[30, 29, 62, 79], [27, 97, 61, 190], [78, 22, 161, 46], [86, 87, 105, 134], [133, 87, 152, 134], [219, 63, 237, 144]], windows: [[38, 24], [195, 24]] },
  { furn: [[28, 77, 67, 191], [83, 113, 125, 191], [81, 32, 136, 84], [182, 31, 228, 74], [182, 93, 226, 190]], windows: [[120, 25]] },
  { furn: [[26, 28, 84, 67], [24, 84, 69, 184], [188, 28, 228, 73], [186, 86, 233, 187]], windows: [[50, 25], [209, 25]] },
  { furn: [[30, 31, 75, 65], [118, 28, 148, 58], [183, 29, 226, 68], [26, 89, 70, 126], [82, 129, 150, 174], [188, 135, 227, 165]],
    walls: [[[110, 21], [110, 76], [110, 68], 'Quarto'], [[163, 21], [163, 76], [163, 68], 'Escritório'], [[110, 65], [163, 65], [137, 65], 'Banheiro']], windows: [[52, 24], [207, 24]] },
  { furn: [[25, 33, 75, 65], [99, 45, 230, 83], [45, 107, 96, 169], [127, 109, 191, 169], [216, 89, 235, 169]] },
  { furn: [[24, 28, 86, 60], [24, 81, 75, 116], [108, 79, 169, 115], [181, 28, 227, 64], [177, 144, 232, 184], [68, 150, 120, 177]],
    walls: [[[20, 130], [160, 130], [104, 130], 'Sala de operações'], [[171, 132], [171, 190], [171, 143], 'Arquivo']] },
  { furn: [[29, 25, 85, 63], [104, 33, 153, 59], [189, 35, 223, 64], [71, 95, 130, 123], [29, 141, 64, 174], [178, 111, 227, 164]],
    walls: [[[20, 75], [235, 75], [127, 75], 'Escritórios'], [[159, 77], [159, 186], [159, 132], 'Arquivo']], windows: [[53, 25], [130, 25], [216, 25]] },
]
function extra(id: string, name: string, index: number, outside: Draft, entrance: Point) {
  const d = map(id, name, 'extra', 44, 40, true, [index % 4 / 4, Math.floor(index / 4) / 3, 1 / 4, 1 / 3], 256, 227.67)
  // Cada planta residencial agora tem um arquivo exclusivo em alta definição.
  // As mesmas coordenadas normalizadas mantêm a grade e as saídas intactas.
  if (index <= 3 && d.scene.art) {
    d.scene.art.url = import.meta.env.BASE_URL + 'cedro/house-' + index + '-hd.webp'
    d.scene.art.crop = [0, 0, 1, 1]
    d.scene.art.pixels = [1331, 1182]
  }
  const layout = layouts[index]
  floor(d, [23, 24, 233, 194], [119, 190, 139, 218])
  if (index <= 3 || !INTERIORS['extra-' + index]) solid(d, ...layout.furn)
  const planKey = index <= 3 ? 'house-' + index : 'extra-' + index
  d.plan = planKey
  if (!INTERIORS[planKey]) {
    for (const wall of layout.closedWalls ?? []) wallLine(d, ...wall)
    for (const wall of layout.walls ?? []) barrier(d, ...wall)
  }
  for (const p of layout.windows ?? []) windowAt(d, p, p[1] < 40 ? 'n' : p[0] < 120 ? 'w' : 'e')
  join(outside, entrance, name, d, [128, 209], 'Sair', true)
  const detected = index <= 3 ? (HOUSE_WALLS as Record<string, { walls: string; open: string }>)['house-' + index + '-hd'] : undefined
  if (detected) {
    for (const c of detected.walls.split(' ')) { d.open.delete(c); d.opaque.add(c) }
    for (const c of detected.open.split(' ').filter(Boolean)) d.open.add(c)
  }
  return d
}

// Os seis estabelecimentos da primeira folha têm pisos e mobiliário próprios.
function service(id: string, name: string, index: number, outside: Draft, entrance: Point) {
  const d = map(id, name, 'interiors', 44, 44, true, [index % 3 / 3, Math.floor(index / 3) / 2, 1 / 3, 1 / 2], 256, 256)
  // Planta individual remasterizada (mesmas coordenadas da imagem original).
  if (index === 3 && d.scene.art) {
    d.scene.art.url = import.meta.env.BASE_URL + 'cedro/diner-hd.webp'
    d.scene.art.crop = [0, 0, 1, 1]
    d.scene.art.pixels = [1254, 1254]
  }
  const bottom = index === 4 ? 64 : 128
  floor(d, [21, 28, 235, 218], [bottom - 11, 214, bottom + 11, 247])
  const obstacles: Rect[][] = [
    [[35, 53, 114, 82], [35, 98, 114, 121], [148, 25, 231, 76], [176, 111, 211, 139], [67, 143, 153, 179], [181, 159, 222, 196]],
    [[29, 32, 89, 79], [115, 32, 154, 80], [179, 32, 226, 80], [75, 115, 153, 161], [193, 121, 228, 174], [30, 172, 54, 200]],
    [[80, 46, 138, 81], [45, 113, 94, 199], [128, 113, 174, 199], [180, 35, 224, 66]],
    [[28, 31, 46, 76], [69, 34, 196, 79], [66, 84, 190, 100], [21, 113, 49, 188], [203, 111, 232, 188], [78, 130, 115, 157], [140, 131, 181, 156]],
    [[16, 33, 52, 79], [15, 126, 47, 151], [108, 37, 147, 78], [189, 37, 227, 78], [108, 138, 147, 178], [189, 138, 227, 178]],
    [[34, 35, 234, 65], [47, 77, 96, 140], [113, 77, 162, 140], [185, 90, 228, 122], [34, 164, 80, 178], [112, 160, 149, 177], [176, 160, 208, 178]],
  ]
  // planta marcada à mão: os móveis vêm de lá (estes retângulos eram de outra arte)
  if (!INTERIORS['service-' + index]) solid(d, ...obstacles[index])
  d.plan = 'service-' + index
  if (index === 0 && !INTERIORS[d.plan]) {
    barrier(d, [139, 22], [139, 144], [139, 97], 'Acesso às celas')
    barrier(d, [139, 96], [234, 96], [159, 96], 'Sala de interrogatório')
  }
  if (index === 1 && !INTERIORS[d.plan]) {
    for (const [l, r, x] of [[23, 99, 83], [99, 168, 158], [168, 235, 221]]) barrier(d, [l, 98], [r, 98], [x, 98], 'Consultório')
  }
  if (index === 4 && !INTERIORS[d.plan]) {
    for (const [l, r, x] of [[85, 163, 109], [163, 235, 191]]) {
      barrier(d, [l, 91], [r, 91], [x, 91], 'Quarto')
      barrier(d, [l, 113], [r, 113], [x, 113], 'Quarto')
    }
  }
  windowAt(d, [62, 30], 'n'); windowAt(d, [215, 30], 'n')
  join(outside, entrance, name, d, [bottom, 239], 'Sair', true)
  return d
}

service('cedro_delegacia', 'Delegacia', 0, centro, [125, 263])
service('cedro_clinica', 'Clínica', 1, centro, [644, 257])
service('cedro_igreja', 'Igreja de São Miguel', 2, centro, [388, 146])
service('cedro_lanchonete', 'Lanchonete', 3, centro, [290, 456])
service('cedro_motel', 'Motel', 4, centro, [518, 456])
service('cedro_mercado', 'Mercado', 5, centro, [611, 144])
extra('cedro_prefeitura', 'Prefeitura', 11, centro, [640, 366])
extra('cedro_biblioteca', 'Biblioteca municipal', 11, centro, [135, 365])
extra('cedro_loja', 'Loja de conveniência', 4, centro, [85, 146])
extra('cedro_escritorio', 'Escritório', 11, centro, [209, 146])
extra('cedro_posto', 'Posto de gasolina', 4, cidade, [348, 437])
extra('cedro_oficina', 'Oficina mecânica', 5, cidade, [85, 420])
extra('cedro_galpao', 'Galpão industrial', 6, cidade, [220, 420])

const casas: Point[] = [[92, 248], [247, 246], [362, 247], [86, 359], [250, 359], [362, 361], [73, 472], [208, 472], [333, 472], [471, 472], [621, 473]]
casas.forEach((p, i) => extra('cedro_casa_' + (i + 1), 'Casa ' + String(i + 1).padStart(2, '0'), i === 7 ? 3 : i % 3, bairro, p))
service('cedro_capela', 'Capela do cemitério', 2, bairro, [121, 135])
extra('cedro_mausoleu', 'Mausoléu', 10, bairro, [330, 130])
extra('cedro_fazenda', 'Casa da fazenda', 2, campo, [215, 148])
extra('cedro_garagem_rural', 'Garagem rural', 5, campo, [310, 149])
extra('cedro_celeiro', 'Celeiro', 7, campo, [450, 146])
extra('cedro_deposito_rural', 'Depósito de ferramentas', 6, campo, [555, 148])
extra('cedro_cabana_antiga', 'Cabana abandonada', 3, campo, [95, 423])
extra('cedro_guarda_florestal', 'Cabana do guarda florestal', 8, mata, [136, 135])
extra('cedro_bombas', 'Estação de bombeamento', 9, mata, [632, 82])
extra('cedro_bunker', 'Bunker de treinamento', 10, academia, [590, 90])
extra('cedro_ginasio', 'Ginásio e equipamentos', 6, academia, [488, 200])
extra('cedro_garagem_academia', 'Garagem da academia', 5, academia, [112, 313])
extra('cedro_armazem_academia', 'Armazém de treinamento', 6, academia, [428, 365])

// Cada nova área tem uma imagem original inteira em alta definição, uma
// máscara individual de piso/obstáculos e suas próprias portas e saídas.
for (const area of EXPANSION_AREAS) {
  const d = map(area.id, area.name, area.id, area.grid[0], area.grid[1], area.indoor)
  d.plan = area.id
  if (!d.scene.art) throw Error('Arte ausente: ' + area.id)
  d.scene.art.url = import.meta.env.BASE_URL + 'cedro/expansion/' + area.id.replace(/^cedro_/, '') + '.webp'
  d.scene.art.pixels = area.pixels
  d.scene.art.actorScale = area.scale
  floor(d, ...area.floors)
  for (const p of area.paths ?? []) trail(d, p.line, p.radius)
  for (const r of area.walls ?? []) {
    const a = cell(d, [r[0], r[1]]), b = cell(d, [r[2], r[3]])
    for (let y = a.y; y <= b.y; y++) for (let x = a.x; x <= b.x; x++) {
      d.open.delete(k({ x, y }))
    }
  }
  for (let y = 0; y < d.scene.depth; y++) for (let x = 0; x < d.scene.width; x++) {
    if (!d.open.has(k({ x, y }))) d.opaque.add(k({ x, y }))
  }
  solid(d, ...(area.furniture ?? []))
  for (const r of area.clear ?? []) {
    floor(d, r)
    const a = cell(d, [r[0], r[1]]), b = cell(d, [r[2], r[3]])
    for (let y = a.y; y <= b.y; y++) for (let x = a.x; x <= b.x; x++) d.opaque.delete(k({ x, y }))
  }
  // Passagem com uma única célula de largura: fechar a porta impede cruzar
  // o vão, inclusive com a parede da imagem ocupando várias células.
  for (const door of area.doors ?? []) {
    const a = cell(d, door.from), b = cell(d, door.to)
    if (a.x !== b.x && a.y !== b.y) throw Error('Porta diagonal: ' + area.id)
    const len = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))
    for (let i = 0; i <= len; i++) {
      const p = { x: a.x + Math.sign(b.x - a.x) * i, y: a.y + Math.sign(b.y - a.y) * i }
      d.open.add(k(p)); d.opaque.delete(k(p))
    }
    const p = { x: Math.floor((a.x + b.x) / 2), y: Math.floor((a.y + b.y) / 2) }
    const id = d.scene.id + '_porta_' + d.scene.portals.length
    d.scene.portals.push({ id, at: p, label: door.label, targetScene: d.scene.id, spawn: p, local: true })
  }
  for (const p of area.windows ?? []) windowAt(d, p.at, p.side)
  for (const p of area.lights ?? []) light(d, p)
}
for (const link of EXPANSION_LINKS) {
  const from = maps.find(d => d.scene.id === link.from)
  const to = maps.find(d => d.scene.id === link.to)
  if (!from || !to) throw Error('Destino de expansão inexistente: ' + link.to)
  // mapa de rua marcado à mão (tudo caminhável depois): a saída fica exatamente onde foi pedida
  if (TERRAIN[link.from]) {
    const c = cell(from, link.at)
    for (let y = c.y - 1; y <= c.y + 1; y++) for (let x = c.x - 1; x <= c.x + 1; x++) from.open.add(k({ x, y }))
  }
  join(from, link.at, link.label, to, link.entry, link.back, link.door)
}

export const CEDRO_START = nearest(cidade, [295, 435], true)
// Materializa a grade de colisão e mantém a arte intacta.
  // mapas de rua: tudo caminhável, menos prédios, água e cercas marcados à mão
// plantas internas marcadas à mão: paredes, portas (trancáveis) e correções
for (const d of maps) {
  const plan = d.plan ? INTERIORS[d.plan] : undefined
  if (!plan) continue
  const { scene, open, opaque } = d
  const cells = (b: [number, number, number, number]) => {
    const out: string[] = []
    for (let y = Math.max(0, b[1]); y <= Math.min(scene.depth - 1, b[3]); y++)
      for (let x = Math.max(0, b[0]); x <= Math.min(scene.width - 1, b[2]); x++) out.push(x + ',' + y)
    return out
  }
  // libera móveis marcados grandes demais — nunca parede (parede é o que tapa a visão)
  for (const b of plan.open ?? []) for (const c of cells(b)) if (!opaque.has(c)) open.add(c)
  for (const b of plan.solid ?? []) for (const c of cells(b)) open.delete(c)
  for (const b of plan.wallBoxes ?? []) for (const c of cells(b)) { open.delete(c); opaque.add(c) }
  for (const l of plan.walls ?? []) for (const [x, y] of lineCells(l)) {
    if (x < 0 || y < 0 || x >= scene.width || y >= scene.depth) continue
    open.delete(x + ',' + y); opaque.add(x + ',' + y)
  }
  for (const l of plan.bars ?? []) for (const [x, y] of lineCells(l)) open.delete(x + ',' + y)
  if (plan.windows) {
    // janelas no lugar do desenho: a casa livre mais perto de cada uma
    scene.pieces = scene.pieces.filter((p) => !(p.kind === 'wall' && p.variant === 'window'))
    const doorsAt = new Set(scene.portals.map((p) => k(p.at)))
    for (const [wx, wy] of plan.windows) {
      let at: GridPos | null = null
      for (let r = 0; r < 5 && !at; r++)
        for (let y = wy - r; y <= wy + r && !at; y++) for (let x = wx - r; x <= wx + r && !at; x++)
          if (Math.max(Math.abs(x - wx), Math.abs(y - wy)) === r && open.has(x + ',' + y) && !doorsAt.has(x + ',' + y)) at = { x, y }
      if (!at) continue
      // lado da janela = onde está a parede mais perto (para fora do prédio)
      let side: Side = wy < scene.depth / 2 ? 'n' : 's'
      for (let r = 1, found = false; r <= 5 && !found; r++)
        for (const [dx, dy, sd] of [[0, -1, 'n'], [0, 1, 's'], [-1, 0, 'w'], [1, 0, 'e']] as const)
          if (!found && opaque.has(at.x + dx * r + ',' + (at.y + dy * r))) { side = sd; found = true }
      scene.pieces.push({ kind: 'wall', at, side, variant: 'window' })
    }
  }
  if (plan.seats) scene.seats = plan.seats.map(([box, dir]) => ({ box, dir }))
  plan.doors?.forEach((door, i) => door.cells.forEach(([x, y], j) => {
    const c = x + ',' + y
    open.add(c); opaque.delete(c)
    scene.portals.push({ id: scene.id + '_door_' + i + '_' + j, at: { x, y }, label: door.name, targetScene: scene.id,
      spawn: { x, y }, local: true, doorKey: scene.id + '_door_' + i, ...(j ? { ghost: true } : {}) })
  }))
}
for (const d of maps) {
  const { scene, open, opaque } = d
  const t = TERRAIN[scene.id]
  if (!t) continue
  {
    open.clear(); opaque.clear()
    for (let y = 0; y < scene.depth; y++) for (let x = 0; x < scene.width; x++) open.add(x + ',' + y)
    const box = (b: [number, number, number, number], fn: (c: string) => void) => {
      for (let y = Math.max(0, b[1]); y <= Math.min(scene.depth - 1, b[3]); y++)
        for (let x = Math.max(0, b[0]); x <= Math.min(scene.width - 1, b[2]); x++) fn(x + ',' + y)
    }
    for (const b of t.buildings) box(b, (c) => { open.delete(c); opaque.add(c) })
    scene.buildings = t.buildings
    for (const b of t.water ?? []) box(b, (c) => open.delete(c))
    for (const l of [...(t.waterLines ?? []), ...(t.fences ?? [])]) for (const [x, y] of lineCells(l)) open.delete(x + ',' + y)
    for (const c of t.hedges?.split(' ') ?? []) if (c) { open.delete(c); opaque.add(c) }
    scene.water = undefined
    // porta marcada um pouco para dentro do prédio: abre o caminho até a rua
    for (const p of scene.portals) {
      open.add(k(p.at)); opaque.delete(k(p.at))
      const prev = new Map<string, string | null>([[k(p.at), null]])
      const q = [p.at]
      let hit: string | null = null
      for (let i = 0; i < q.length && !hit; i++) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const c = { x: q[i].x + dx, y: q[i].y + dy }
        if (c.x < 0 || c.y < 0 || c.x >= scene.width || c.y >= scene.depth || prev.has(k(c))) continue
        prev.set(k(c), k(q[i]))
        if (open.has(k(c))) { hit = k(c); break }
        q.push(c)
      }
      for (let c = hit; c; c = prev.get(c) ?? null) { open.add(c); opaque.delete(c) }
    }
  }
}
// quem chega num mapa de rua não pode aparecer dentro de um prédio
const byId = new Map(maps.map((d) => [d.scene.id, d]))
for (const d of maps) for (const p of d.scene.portals) {
  const t = byId.get(p.targetScene)
  if (!t || !TERRAIN[p.targetScene] || t.open.has(k(p.spawn))) continue
  const doors = new Set(t.scene.portals.map((q) => k(q.at)))
  search: for (let r = 1; r < 12; r++)
    for (let y = p.spawn.y - r; y <= p.spawn.y + r; y++) for (let x = p.spawn.x - r; x <= p.spawn.x + r; x++) {
      const c = { x, y }
      if (Math.max(Math.abs(x - p.spawn.x), Math.abs(y - p.spawn.y)) !== r || !t.open.has(k(c)) || doors.has(k(c))) continue
      p.spawn = c
      break search
    }
}
export const CEDRO_SCENES: Scene[] = maps.map(d => {
  const { scene, open, opaque } = d

  // Encontros de duas paredes nunca podem fechar o vão de uma porta.
  for (const p of scene.portals) {
    open.add(k(p.at))
    opaque.delete(k(p.at))
  }
  scene.opaque = [...opaque].map((c) => {
    const [x, y] = c.split(',').map(Number)
    return { x, y }
  })
  scene.blocked = []
  for (let y = 0; y < scene.depth; y++) for (let x = 0; x < scene.width; x++)
    if (!open.has(k({ x, y }))) scene.blocked.push({ x, y })
  return scene
})


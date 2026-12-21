// Mapas de rua da Vila do Cedro, marcados à mão em cima da arte (em casas da grade).
// Tudo é caminhável (ruas, calçadas, grama, mato), menos:
//  - prédios: bloqueiam e tapam a visão (dá pra escalar: ver climbCells);
//  - água: bloqueia (pontes e pedras de travessia ficam livres);
//  - cercas/muros altos: bloqueiam a passagem, mas não a visão.
export type Box = [number, number, number, number] // x0, y0, x1, y1 (inclusive)
export type Line = { pts: [number, number][]; w?: number }
export type Terrain = { buildings: Box[]; water?: Box[]; waterLines?: Line[]; fences?: Line[] }

export const TERRAIN: Record<string, Terrain> = {
  mapa_inicial: {
    buildings: [
      [10, 7, 14, 12], [23, 20, 26, 21], [30, 18, 37, 22], [50, 18, 59, 31], [53, 15, 56, 18], [30, 30, 43, 38],
      [1, 29, 3, 35], [3, 31, 11, 35], [11, 29, 14, 31], [14, 34, 19, 39],
      [91, 7, 103, 12], [84, 12, 88, 16], [113, 4, 116, 9],
      [63, 33, 75, 39], [81, 31, 86, 34], [91, 34, 97, 37], [100, 36, 102, 38], [82, 38, 89, 41], [95, 38, 102, 41],
      [33, 45, 42, 51], [6, 54, 21, 64], [26, 54, 39, 64], [51, 45, 66, 50], [55, 57, 65, 62],
      [70, 47, 77, 50], [86, 47, 95, 51], [85, 52, 92, 55], [73, 56, 81, 59],
    ],
    water: [[5, 2, 36, 8], [0, 8, 9, 18], [9, 12, 21, 18], [21, 12, 27, 13]],
    fences: [
      // muro da academia (o portão fica aberto)
      { pts: [[82, 10], [92, 6], [117, 5], [118, 18], [101, 20]] }, { pts: [[95, 20], [84, 18], [82, 10]] },
      // cerca do cemitério (entrada no alto)
      { pts: [[64, 20], [61, 20], [61, 28], [74, 28], [74, 20], [67, 20]] },
      // pátio da oficina / galpão
      { pts: [[6, 57], [6, 69], [33, 69], [42, 64]] },
    ],
  },
  cedro_centro: {
    buildings: [
      [0, 4, 6, 18], [7, 6, 16, 20], [24, 6, 35, 20], [45, 3, 64, 17], [53, 0, 57, 3],
      [7, 23, 28, 36], [0, 32, 3, 41], [8, 42, 28, 51], [0, 53, 12, 70], [28, 52, 52, 63],
      [73, 6, 97, 17], [103, 11, 107, 20], [82, 24, 102, 34], [81, 42, 100, 50], [58, 52, 91, 64], [98, 53, 107, 66],
    ],
    water: [[51, 33, 57, 37]], // chafariz
  },
  cedro_bairro: {
    buildings: [
      [8, 1, 24, 15], [4, 26, 9, 32], [10, 23, 20, 32], [30, 23, 40, 32], [42, 28, 44, 31], [46, 22, 54, 32], [55, 25, 59, 30],
      [2, 39, 5, 42], [7, 38, 20, 47], [30, 38, 39, 47], [40, 37, 44, 41], [47, 38, 59, 45], [55, 36, 58, 39],
      [6, 53, 15, 63], [25, 55, 36, 63], [42, 54, 52, 63], [61, 55, 75, 64], [82, 55, 93, 64], [56, 1, 62, 9],
    ],
    fences: [
      { pts: [[5, 17], [14, 17]] }, { pts: [[21, 17], [27, 17]] }, // murinho da capela
      { pts: [[31, 17], [43, 17]] }, { pts: [[49, 17], [80, 17]] }, // cemitério (portão aberto)
    ],
  },
  cedro_fazendas: {
    buildings: [[22, 8, 44, 18], [12, 45, 15, 48], [7, 52, 18, 59], [54, 6, 58, 14], [57, 6, 70, 18], [72, 11, 83, 17]],
    water: [[80, 34, 97, 40]],
  },
  cedro_mata: {
    buildings: [[6, 5, 23, 16], [83, 3, 101, 15]],
    water: [[102, 9, 107, 14], [73, 16, 107, 26], [80, 26, 107, 31], [86, 31, 107, 39]],
    // riacho: livre só na ponte (y 24–28) e nas pedras (y 56–60)
    waterLines: [
      { pts: [[42, 9], [43, 18], [45, 23]], w: 1 },
      { pts: [[48, 29], [50, 36], [52, 45], [57, 52], [60, 55]], w: 1 },
      { pts: [[63, 61], [66, 66], [70, 71]], w: 1 },
    ],
  },
  cedro_academia: {
    buildings: [[19, 9, 57, 27], [10, 13, 16, 21], [60, 14, 77, 29], [75, 7, 85, 12], [6, 34, 21, 43], [54, 45, 65, 53]],
    fences: [
      { pts: [[4, 61], [36, 61]] }, { pts: [[45, 61], [104, 61]] },
      { pts: [[4, 14], [4, 58]] }, { pts: [[103, 18], [104, 58]] },
      { pts: [[6, 12], [32, 12]] }, { pts: [[77, 18], [100, 18]] },
    ],
  },
}

/** Casas de uma linha (Bresenham), com espessura opcional. */
export function lineCells(line: Line): [number, number][] {
  const out: [number, number][] = []
  const w = line.w ?? 0
  for (let i = 1; i < line.pts.length; i++) {
    let [x0, y0] = line.pts[i - 1]
    const [x1, y1] = line.pts[i]
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    for (;;) {
      for (let a = -w; a <= w; a++) for (let b = -w; b <= w; b++) out.push([x0 + a, y0 + b])
      if (x0 === x1 && y0 === y1) break
      const e2 = 2 * err
      if (e2 >= dy) { err += dy; x0 += sx }
      if (e2 <= dx) { err += dx; y0 += sy }
    }
  }
  return out
}

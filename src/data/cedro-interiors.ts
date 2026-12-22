// Plantas internas da Vila do Cedro, marcadas à mão em cima da arte (em casas da grade).
// - walls: linhas de parede (bloqueiam e tapam a visão);
// - doors: portas entre cômodos; o Mestre tranca/destranca (todas as casas da porta juntas);
// - open: libera móveis marcados grandes demais (nunca parede; vem antes do solid);
// - bars: grades (celas): bloqueiam, mas dá pra ver através;
// - solid: móveis grandes que bloqueiam (sem tapar a visão);
// - windows: onde ficam as janelas (perto delas dá pra espiar a rua);
// - seats: bancos, sofás, poltronas e banquetas, com a direção em que se senta.
import type { Box, Line } from './cedro-terrain'
export type Door = { cells: [number, number][]; name: string }
type Dir = 'down' | 'left' | 'right' | 'up'
export type Interior = {
  walls?: Line[]; wallBoxes?: Box[]; bars?: Line[]; doors?: Door[]; open?: Box[]; solid?: Box[]
  /** casas logo abaixo/ao lado de cada janela do desenho (para espiar lá fora) */
  windows?: [number, number][]
  /** lugares de sentar: área + para onde a pessoa fica virada */
  seats?: [Box, Dir][]
}
/** parede horizontal na linha y, de x0 a x1 */
const H = (y: number, x0: number, x1: number): Line => ({ pts: [[x0, y], [x1, y]] })
/** parede vertical na coluna x, de y0 a y1 */
const V = (x: number, y0: number, y1: number): Line => ({ pts: [[x, y0], [x, y1]] })
/** porta: retângulo de casas */
const D = (name: string, x0: number, y0: number, x1 = x0, y1 = y0): Door => {
  const cells: [number, number][] = []
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push([x, y])
  return { name, cells }
}

// fachada (parede da frente), deixando o vão da porta de entrada
const front = (y0: number, y1: number, gap0: number, gap1: number): Box[] => [[2, y0, gap0 - 1, y1], [gap1 + 1, y0, 41, y1]]
/** as quatro janelas da fachada das plantas do atlas extra */
const frontWindows = (y: number): [number, number][] => [[8, y], [14, y], [29, y], [36, y]]

export const INTERIORS: Record<string, Interior> = {
  // ── Casas (paredes detectadas na arte; aqui só as portas) ──
  'house-0': {
    walls: [V(19, 12, 16), H(12, 22, 25), V(29, 12, 16), V(19, 17, 21), V(26, 20, 24)],
    doors: [D('Quarto principal', 19, 13, 19, 15), D('Banheiro', 23, 12, 24, 12), D('Quarto de hóspedes', 29, 13, 29, 15),
      D('Sala de estar', 19, 18, 19, 20), D('Cozinha', 26, 21, 26, 23)],
    windows: [[11, 5], [23, 5], [35, 5], [8, 32], [14, 32], [30, 32], [36, 32]],
    seats: [[[10, 22, 15, 25], 'down'], [[18, 26, 21, 30], 'left']],
  },
  'house-1': {
    walls: [V(18, 10, 14), V(18, 17, 21), H(11, 19, 26), V(18, 22, 32)],
    doors: [D('Quarto principal', 18, 11, 18, 13), D('Cozinha', 18, 18, 18, 20), D('Banheiro', 21, 11, 22, 11),
      D('Quarto de hóspedes', 27, 12, 28, 13), D('Escritório', 26, 19, 26, 20), D('Sala de jantar', 26, 26, 26, 27),
      D('Sala de estar', 18, 25, 18, 26)],
    windows: [[11, 5], [22, 5], [34, 5], [8, 33], [14, 33], [29, 33], [36, 33]],
    seats: [[[8, 29, 13, 32], 'up'], [[13, 26, 16, 30], 'left']],
  },
  'house-2': {
    doors: [D('Serviço', 13, 12, 13, 13), D('Despensa', 30, 12, 30, 13), D('Quarto esquerdo', 16, 24, 16, 25), D('Quarto direito', 26, 24, 26, 25)],
    windows: [[10, 5], [21, 5], [35, 5], [8, 33], [14, 33], [29, 33], [36, 33]],
  },
  'house-3': {
    walls: [V(18, 4, 16), H(16, 4, 18), H(12, 19, 25), V(26, 4, 16), H(16, 26, 40), V(26, 16, 24)],
    doors: [D('Quarto abandonado', 18, 13, 18, 14), D('Banheiro', 22, 12, 23, 12), D('Quarto dos fundos', 26, 13, 26, 14),
      D('Cozinha', 26, 21, 26, 23)],
    windows: [[10, 5], [23, 5], [35, 5], [8, 33], [14, 33], [29, 33], [36, 33]],
  },
  // ── Estabelecimentos ──
  // Delegacia
  'service-0': {
    walls: [V(23, 4, 24), H(17, 27, 41), V(27, 17, 25), V(38, 17, 25), H(25, 27, 41), V(32, 25, 29),
      H(23, 3, 9), V(9, 23, 29), H(29, 3, 11), V(12, 24, 29)],
    wallBoxes: [[12, 24, 22, 27], [23, 25, 31, 26], [27, 27, 31, 27], [32, 26, 38, 27], ...front(37, 38, 19, 24)],
    bars: [H(12, 24, 40), V(30, 4, 12), V(35, 4, 12)],
    doors: [D('Escritório', 23, 16, 23, 17), D('Sala de interrogatório', 27, 20, 27, 21), D('Corredor', 25, 25, 26, 26),
      D('Corredor dos fundos', 39, 17, 40, 17), D('Sala do delegado', 39, 25, 40, 27), D('Banheiro', 9, 25, 9, 26),
      D('Passagem lateral', 10, 29, 11, 29), D('Cela 1', 26, 12, 27, 12), D('Cela 2', 32, 12, 33, 12), D('Cela 3', 37, 12, 38, 12)],
    solid: [[5, 4, 17, 6], [7, 11, 12, 13], [14, 11, 18, 13], [7, 17, 12, 20], [14, 17, 18, 20], [16, 28, 26, 30], [31, 20, 34, 22]],
    windows: [[9, 4], [19, 4], [31, 4], [10, 36], [33, 36]],
    seats: [[[7, 34, 13, 36], 'up'], [[29, 34, 35, 36], 'up']],
  },
  // Clínica
  'service-1': {
    walls: [V(16, 4, 15), V(29, 4, 15), H(17, 3, 9), V(9, 17, 23), H(23, 3, 12), V(12, 19, 23), H(19, 12, 26), V(26, 19, 24),
      H(24, 26, 30), H(19, 30, 40), V(30, 19, 31), H(31, 30, 40)],
    wallBoxes: [[9, 15, 40, 16], [3, 16, 8, 16], ...front(36, 37, 17, 23)],
    doors: [D('Consultório 1', 14, 15, 15, 16), D('Consultório 2', 26, 15, 27, 16), D('Consultório 3', 32, 15, 32, 16),
      D('Banheiro', 9, 19, 9, 20), D('Corredor', 10, 23, 11, 23), D('Corredor lateral', 28, 24, 29, 24), D('Farmácia', 35, 31, 36, 31)],
    solid: [[15, 24, 25, 27], [6, 28, 8, 35], [9, 30, 11, 33], [16, 20, 25, 22], [33, 22, 37, 25]],
    windows: [[10, 35], [31, 35]],
    seats: [[[6, 28, 8, 35], 'right'], [[28, 30, 29, 35], 'left']],
  },
  // Igreja / capela
  'service-2': {
    walls: [V(31, 4, 17), H(17, 31, 40)],
    wallBoxes: [[3, 4, 30, 10], [31, 4, 40, 5], [3, 16, 5, 36], [38, 18, 40, 33], ...front(37, 38, 17, 22)],
    doors: [D('Sacristia', 34, 17, 35, 17)],
    solid: [[16, 11, 21, 13], [34, 21, 36, 24]],
    windows: [[6, 11], [12, 11], [25, 11], [6, 20], [6, 27], [37, 20], [37, 28], [8, 36], [31, 36]],
    seats: [[[8, 19, 16, 33], 'up'], [[22, 19, 30, 33], 'up']],
  },
  // Lanchonete
  'service-3': {
    walls: [V(7, 4, 13), V(11, 4, 14), H(14, 2, 11), V(34, 4, 14), H(14, 34, 41)],
    wallBoxes: [[2, 13, 7, 13], [30, 15, 33, 15], ...front(32, 37, 19, 24)],
    doors: [D('Banheiro', 7, 9, 7, 10), D('Corredor dos fundos', 9, 14, 10, 14), D('Cozinha', 31, 15, 32, 15), D('Escritório', 34, 11, 34, 12)],
    solid: [[12, 14, 29, 16], [12, 5, 16, 13], [16, 4, 27, 10], [27, 5, 33, 10], [3, 18, 7, 20], [3, 25, 7, 27], [36, 18, 40, 20], [36, 25, 40, 27], [15, 22, 18, 25], [24, 22, 28, 25]],
    windows: [[6, 31], [13, 31], [31, 31], [38, 31]],
    seats: [[[3, 16, 7, 17], 'down'], [[3, 21, 7, 22], 'up'], [[3, 23, 7, 24], 'down'], [[3, 28, 7, 29], 'up'],
      [[36, 16, 40, 17], 'down'], [[36, 21, 40, 22], 'up'], [[36, 23, 40, 24], 'down'], [[36, 28, 40, 29], 'up'], [[14, 17, 26, 18], 'up']],
  },
  // Motel
  'service-4': {
    walls: [V(10, 4, 15), V(15, 4, 15), V(28, 4, 15), H(19, 15, 41), V(15, 19, 35), V(28, 19, 32)],
    wallBoxes: [[2, 15, 10, 16], [15, 14, 41, 15], [15, 32, 41, 34]],
    doors: [D('Depósito', 5, 15, 6, 16), D('Quarto 1', 19, 14, 20, 15), D('Quarto 2', 32, 14, 33, 15), D('Quarto 3', 21, 19, 22, 19), D('Quarto 4', 35, 19, 36, 19)],
    solid: [[22, 5, 25, 10], [36, 5, 39, 10], [22, 22, 25, 27], [36, 22, 39, 27], [2, 22, 9, 27], [3, 29, 5, 34],
      [15, 5, 18, 8], [29, 5, 32, 8], [15, 20, 18, 23], [29, 20, 32, 23]],
    windows: [[19, 31], [25, 31], [31, 31], [38, 31]],
    seats: [[[3, 29, 5, 34], 'right']],
  },
  // Mercado
  'service-5': {
    walls: [V(33, 3, 13)],
    wallBoxes: [[33, 13, 41, 15], ...front(33, 37, 19, 24)],
    doors: [D('Estoque', 33, 10, 33, 12)],
    solid: [[9, 11, 18, 17], [21, 11, 30, 17], [9, 18, 18, 23], [21, 18, 30, 23], [35, 14, 40, 19], [6, 4, 11, 9], [12, 4, 16, 9],
      [19, 4, 25, 9], [27, 5, 32, 9], [3, 13, 6, 24], [5, 26, 14, 30], [23, 27, 35, 30], [38, 21, 40, 32]],
    windows: [[6, 32], [12, 32], [31, 32], [37, 32]],
  },
  // ── Atlas extra ──
  // Loja de conveniência / posto
  'extra-4': {
    walls: [V(11, 4, 10), H(11, 3, 11), V(32, 4, 15)],
    wallBoxes: [[32, 12, 40, 15], ...front(31, 34, 19, 24)],
    doors: [D('Estoque', 11, 6, 11, 7), D('Banheiros', 35, 12, 36, 15)],
    solid: [[3, 13, 6, 30], [12, 14, 15, 24], [19, 14, 22, 24], [27, 14, 29, 22], [16, 7, 25, 11], [26, 6, 30, 11], [13, 8, 15, 10],
      [9, 27, 16, 30], [28, 25, 40, 29], [38, 13, 40, 23]],
    windows: frontWindows(30),
  },
  // Oficina / garagens
  'extra-5': {
    walls: [V(12, 4, 13), H(14, 3, 12), V(10, 14, 20), H(20, 3, 10)],
    wallBoxes: [...front(31, 34, 20, 24)],
    doors: [D('Escritório', 12, 11, 12, 13), D('Banheiro', 10, 18, 10, 19)],
    solid: [[4, 21, 9, 30], [12, 17, 13, 21], [11, 26, 16, 30], [17, 10, 26, 13], [14, 8, 17, 10], [16, 15, 17, 24], [26, 15, 27, 24],
      [37, 16, 40, 23], [35, 26, 40, 30], [39, 8, 40, 13]],
    windows: frontWindows(30),
  },
  // Galpão / depósito / ginásio / armazém
  'extra-6': {
    walls: [V(14, 4, 14), H(15, 3, 14)],
    wallBoxes: [...front(31, 34, 19, 24)],
    doors: [D('Escritório', 14, 13, 14, 14)],
    solid: [[16, 7, 22, 15], [23, 9, 28, 13], [31, 8, 40, 15], [4, 16, 11, 29], [12, 17, 19, 26], [32, 16, 40, 30], [31, 26, 34, 30]],
    windows: frontWindows(30),
  },
  // Celeiro
  'extra-7': {
    wallBoxes: [[3, 4, 40, 15], ...front(31, 34, 19, 24)],
    bars: [V(14, 15, 29), H(19, 4, 13), H(25, 4, 13), V(31, 15, 29), H(19, 32, 40), H(25, 32, 40)],
    doors: [D('Baia 1', 14, 18, 14, 20), D('Baia 2', 14, 23, 14, 25), D('Baia 3', 31, 18, 31, 20), D('Baia 4', 31, 23, 31, 25)],
    windows: frontWindows(30),
  },
  // Cabana do guarda florestal
  'extra-8': {
    walls: [V(18, 2, 11), V(21, 2, 10), V(28, 2, 11), H(10, 21, 28), V(13, 13, 17)],
    wallBoxes: [[4, 12, 18, 13], [14, 13, 18, 18], [19, 12, 24, 19], [29, 12, 40, 18], ...front(31, 34, 20, 24)],
    doors: [D('Quarto', 18, 10, 18, 11), D('Banheiro', 24, 10, 25, 10), D('Escritório', 28, 10, 28, 11)],
    solid: [[5, 5, 11, 9], [5, 15, 12, 21], [15, 21, 17, 27], [20, 23, 22, 26], [33, 20, 36, 26], [36, 8, 38, 10], [29, 4, 32, 9]],
    windows: [[11, 4], [25, 4], [35, 4], ...frontWindows(30)],
    seats: [[[15, 21, 17, 27], 'right']],
  },
  // Estação de bombeamento
  'extra-9': {
    walls: [V(15, 2, 12)],
    wallBoxes: [[4, 12, 15, 14], ...front(31, 34, 19, 24)],
    doors: [D('Sala de controle', 11, 12, 12, 14)],
    solid: [[12, 19, 17, 27], [23, 19, 29, 27], [16, 10, 21, 15], [24, 8, 33, 15], [34, 6, 39, 16], [5, 8, 9, 10]],
    windows: frontWindows(30),
  },
  // Bunker / mausoléu
  'extra-10': {
    walls: [V(16, 2, 10), H(11, 4, 15), V(27, 2, 10), H(11, 28, 40), V(14, 11, 21), H(21, 4, 27), V(32, 11, 21), H(21, 32, 40), V(28, 21, 31)],
    wallBoxes: [...front(31, 34, 19, 24)],
    doors: [D('Depósito 1', 16, 9, 16, 10), D('Depósito 2', 27, 9, 27, 10), D('Arsenal', 34, 11, 35, 11), D('Comunicações', 14, 18, 14, 19),
      D('Sala de reunião', 7, 21, 8, 21), D('Corredor', 23, 21, 24, 21), D('Sala de comando', 32, 17, 32, 18), D('Arquivo', 28, 25, 28, 26)],
    solid: [[11, 25, 21, 29], [19, 13, 29, 19], [4, 12, 13, 17], [4, 3, 15, 9], [28, 3, 39, 8], [17, 4, 26, 7], [37, 12, 40, 20], [29, 23, 38, 27], [4, 23, 6, 30]],
    windows: frontWindows(30),
    seats: [[[10, 24, 21, 24], 'down'], [[12, 30, 20, 30], 'up']],
  },
  // Prefeitura / biblioteca / escritório
  'extra-11': {
    walls: [V(13, 2, 13), V(30, 2, 23), H(14, 4, 30)],
    wallBoxes: [[4, 15, 20, 19], [24, 15, 29, 19], [31, 15, 40, 19], ...front(32, 35, 20, 23)],
    doors: [D('Sala 1', 13, 12, 13, 13), D('Sala de reuniões', 30, 12, 30, 13), D('Escritórios', 21, 14, 23, 19)],
    solid: [[12, 20, 21, 24], [33, 8, 37, 13], [17, 8, 21, 11], [23, 8, 28, 11], [11, 6, 13, 10], [4, 24, 6, 30], [37, 24, 39, 30], [8, 26, 12, 29], [33, 25, 35, 27]],
    windows: [[9, 5], [18, 5], [25, 5], ...frontWindows(31)],
    seats: [[[4, 24, 6, 30], 'right'], [[37, 24, 39, 30], 'left'], [[31, 28, 35, 30], 'up']],
  },
  // Sede da academia (paredes internas do mapa; aqui a fachada, o gramado de fora e as janelas)
  sede: {
    wallBoxes: [[2, 52, 38, 57], [46, 52, 82, 57], [83, 45, 95, 57]],
    windows: [[10, 7], [25, 7], [31, 7], [9, 51], [20, 51], [30, 51], [54, 51], [64, 51], [74, 51]],
  },
  // ── Expansão (ChatGPT): móveis grandes demais trocados por peças, para dar pra entrar e sentar ──
  'cedro_alojamentos': {
    open: [[4, 29, 15, 39], [4, 50, 15, 60], [17, 29, 28, 39], [17, 50, 28, 60], [30, 29, 41, 39], [30, 50, 41, 60], [80, 29, 91, 39], [80, 50, 91, 60], [92, 29, 103, 39], [92, 50, 103, 60], [104, 29, 115, 39], [104, 50, 115, 60], [46, 35, 74, 48]],
    solid: [[5, 35, 8, 39], [5, 29, 12, 31], [13, 29, 15, 34], [5, 54, 8, 60], [18, 35, 21, 39], [18, 29, 25, 31], [26, 29, 28, 34], [18, 54, 21, 60], [31, 35, 34, 39], [31, 29, 38, 31], [39, 29, 41, 34], [31, 54, 34, 60], [81, 35, 84, 39], [81, 29, 88, 31], [89, 29, 91, 34], [81, 54, 84, 60], [93, 35, 96, 39], [93, 29, 100, 31], [101, 29, 103, 34], [93, 54, 96, 60], [105, 35, 108, 39], [105, 29, 112, 31], [113, 29, 115, 34], [105, 54, 108, 60], [50, 38, 55, 46], [65, 38, 70, 46], [57, 41, 63, 44]],
    seats: [[[50, 38, 55, 46], 'right'], [[65, 38, 70, 46], 'left']],
  },
  'cedro_laboratorio': {
    open: [[38, 41, 72, 50]],
    solid: [[47, 41, 52, 49], [67, 41, 72, 49], [55, 43, 65, 46], [41, 46, 44, 49]],
    seats: [[[47, 41, 52, 49], 'right'], [[67, 41, 72, 49], 'left']],
  },
  'cedro_biblioteca-oculta': {
    open: [[42, 32, 70, 46]],
    solid: [[48, 36, 63, 40], [42, 32, 47, 36], [66, 32, 71, 36], [42, 40, 47, 44], [66, 40, 71, 44]],
    seats: [[[42, 32, 47, 36], 'right'], [[66, 32, 71, 36], 'left'], [[42, 40, 47, 44], 'right'], [[66, 40, 71, 44], 'left']],
  },
  'cedro_cinema': {
    // poltronas: dá pra andar entre as fileiras e sentar olhando a tela
    open: [[15, 18, 27, 36], [32, 18, 44, 36], [76, 18, 88, 36], [93, 18, 106, 36], [27, 49, 45, 64]],
    solid: [[32, 49, 41, 52], [33, 54, 40, 57], [32, 59, 41, 62]],
    seats: [[[15, 18, 27, 36], 'up'], [[32, 18, 44, 36], 'up'], [[76, 18, 88, 36], 'up'], [[93, 18, 106, 36], 'up'],
      [[32, 49, 41, 52], 'down'], [[32, 59, 41, 62], 'up'], [[27, 53, 31, 59], 'right'], [[42, 53, 45, 59], 'left']],
  },
  'cedro_hospital': {
    open: [[5, 27, 25, 37], [5, 39, 25, 49], [92, 27, 114, 37], [92, 39, 114, 49], [38, 9, 61, 20], [88, 12, 115, 20]],
    solid: [[11, 29, 15, 36], [16, 27, 25, 31], [4, 27, 8, 33], [11, 41, 15, 48], [16, 39, 25, 43], [4, 39, 8, 45],
      [104, 29, 109, 36], [95, 27, 103, 31], [111, 27, 115, 33], [104, 41, 109, 48], [95, 39, 103, 43], [111, 39, 115, 45],
      [44, 10, 50, 18], [38, 5, 61, 9], [96, 13, 107, 17]],
  },
  'cedro_mansao-terreo': {
    open: [[40, 34, 80, 48], [5, 54, 31, 67], [84, 14, 115, 21]],
    solid: [[47, 34, 53, 41], [67, 34, 73, 41], [54, 37, 65, 41], [41, 42, 45, 47], [75, 42, 79, 47], [10, 56, 27, 62], [5, 50, 26, 52], [92, 14, 103, 19]],
    seats: [[[47, 34, 53, 41], 'right'], [[67, 34, 73, 41], 'left'], [[10, 54, 27, 55], 'down'], [[10, 63, 27, 64], 'up']],
  },
}

/**
 * Personagens prontos da mesa (com folhas de andar, sentar e luta).
 * Aparecem no Acervo, na pasta "Personagens da mesa", para todo mundo.
 * As 4 personagens antigas (Moira, Lucia…) saíram da lista, mas as folhas continuam
 * aqui para tokens antigos que ainda usam essas imagens.
 */
export type MesaCharacter = { id: string; name: string; color: string; hpMax: number; ac: number; size: number; klass: string }
export const MESA_CHARACTERS: MesaCharacter[] = [
  { id: 'aristocrata', name: 'Aristocrata', color: '#b8433a', hpMax: 16, ac: 12, size: 1, klass: 'Nobre' },
  { id: 'gotica', name: 'Gótica', color: '#4b5fb0', hpMax: 12, ac: 12, size: 1, klass: 'Estudante' },
  { id: 'lobisomem', name: 'Lobisomem', color: '#8a6a3a', hpMax: 58, ac: 12, size: 1.5, klass: 'Monstro' },
  { id: 'monstro-lupino', name: 'Monstro lupino', color: '#9b2f3a', hpMax: 70, ac: 13, size: 1.5, klass: 'Monstro' },
  { id: 'rastejante-cabeludo', name: 'Rastejante cabeludo', color: '#5d6b62', hpMax: 30, ac: 13, size: 1.2, klass: 'Monstro' },
  { id: 'rastejante-cinza', name: 'Rastejante cinza', color: '#7d8590', hpMax: 45, ac: 13, size: 1.2, klass: 'Monstro' },
]
const SHEETS = new Set(['moira', 'lucia', 'personagem-3', 'personagem-4', ...MESA_CHARACTERS.map((c) => c.id)])
export const mesaImage = (id: string) => `${import.meta.env.BASE_URL}characters/${id}.png`

/** id da folha pela imagem do token (só imagens da pasta characters/ têm folhas). */
function sheetId(image?: string) {
  const m = image?.match(/characters\/([a-z0-9-]+)\.png$/)
  return m && SHEETS.has(m[1]) ? m[1] : undefined
}

/**
 * Folha de caminhada (4 linhas: frente, esquerda, direita, costas × 4 quadros de passada,
 * quadros de 160 px de altura; a largura varia). Imagens enviadas pelo jogador
 * não têm folha: no mapa 2D elas usam a animação das pernas por código.
 */
export function walkSheetFor(image?: string) {
  const id = sheetId(image)
  return id ? `${import.meta.env.BASE_URL}characters/${id}-walk.png` : undefined
}

/** Folha "sentado" (4 linhas: frente, esquerda, direita, costas; quadros de 320 px de altura, o dobro da caminhada). */
export function sitSheetFor(image?: string) {
  const id = sheetId(image)
  return id ? `${import.meta.env.BASE_URL}characters/${id}-sit.png` : undefined
}

/** Folha "em combate" (pose de luta parada; mesmo formato da folha de sentado). */
export function fightSheetFor(image?: string) {
  const id = sheetId(image)
  return id ? `${import.meta.env.BASE_URL}characters/${id}-fight.png` : undefined
}

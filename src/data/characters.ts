/**
 * Folhas antigas guardadas no site (personagens que já estão em tokens e acervos).
 * Personagens novos vêm da folha de sprites que cada um envia no Acervo (ver lib/spritesheet).
 */
const SHEETS = new Set(['moira', 'lucia', 'personagem-3', 'personagem-4', 'aristocrata', 'gotica', 'lobisomem', 'monstro-lupino', 'rastejante-cabeludo', 'rastejante-cinza'])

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

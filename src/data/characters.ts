/** Artes originais adaptadas das quatro referências fornecidas para a mesa. */
export const CHARACTER_PRESETS = [
  { id: 'moira', name: 'Moira Sinclair', image: 'moira.png' },
  { id: 'lucia', name: "Lucia D’Angelo", image: 'lucia.png' },
  { id: 'personagem-3', name: 'Personagem 3', image: 'personagem-3.png' },
  { id: 'personagem-4', name: 'Personagem 4', image: 'personagem-4.png' },
].map(p => ({ ...p, image: `${import.meta.env.BASE_URL}characters/${p.image}` }))

/**
 * Folha de caminhada de uma personagem da mesa (4 linhas: frente, esquerda, direita,
 * costas × 4 quadros de passada, cada quadro 128×160). Imagens enviadas pelo jogador
 * não têm folha: no mapa 2D elas usam a animação das pernas por código.
 */
export function walkSheetFor(image?: string) {
  const m = image?.match(/characters\/(moira|lucia|personagem-3|personagem-4)\.png$/)
  return m ? `${import.meta.env.BASE_URL}characters/${m[1]}-walk.png` : undefined
}

/** Folha "sentado" (4 linhas: frente, esquerda, direita, costas; cada quadro 256×320, o dobro da caminhada). */
export function sitSheetFor(image?: string) {
  const m = image?.match(/characters\/(moira|lucia|personagem-3|personagem-4)\.png$/)
  return m ? `${import.meta.env.BASE_URL}characters/${m[1]}-sit.png` : undefined
}

/** Folha "em combate" (pose de luta parada; mesmo formato da folha de sentado). */
export function fightSheetFor(image?: string) {
  const m = image?.match(/characters\/(moira|lucia|personagem-3|personagem-4)\.png$/)
  return m ? `${import.meta.env.BASE_URL}characters/${m[1]}-fight.png` : undefined
}

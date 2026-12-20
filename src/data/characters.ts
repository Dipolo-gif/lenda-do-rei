/** Artes originais adaptadas das quatro referências fornecidas para a mesa. */
export const CHARACTER_PRESETS = [
  { id: 'moira', name: 'Moira Sinclair', image: 'moira.png' },
  { id: 'lucia', name: "Lucia D’Angelo", image: 'lucia.png' },
  { id: 'personagem-3', name: 'Personagem 3', image: 'personagem-3.png' },
  { id: 'personagem-4', name: 'Personagem 4', image: 'personagem-4.png' },
].map(p => ({ ...p, image: `${import.meta.env.BASE_URL}characters/${p.image}` }))


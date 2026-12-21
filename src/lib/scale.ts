/**
 * Escala única do jogo. Tudo (2D e 3D) é medido a partir daqui.
 * 1 casa do mapa = 1,5 m (é a conta da régua). No 3D, 1 casa = 1 unidade.
 */
export const METERS_PER_CELL = 1.5
export const meters = (m: number) => m / METERS_PER_CELL

/** Altura padrão de qualquer personagem (jogador ou NPC): 2 m. */
export const PERSON_HEIGHT = meters(2)
/** Paredes por dentro das casas: 3 m (um pouco acima de uma porta de 2,2 m). */
export const INDOOR_WALL_HEIGHT = meters(3)
/**
 * Construções crescem para cima, mantendo o terreno que ocupam no mapa,
 * para a porta ficar na altura de uma pessoa de 2 m.
 */
export const BUILDING_STRETCH = 1.45
export const isBuilding = (id: string) =>
  /^(home_|tavern|blacksmith|church|barracks|tower_|castle|windmill|watermill|lumbermill|city_wall|city_gate|city_corner)/.test(id)

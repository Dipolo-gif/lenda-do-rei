// ─── Catálogo de peças do mapa ───────────────────────────────────────
// Nomes das peças que os mapas podem usar (o mapa 2D desenha cada uma
// a partir da folha src/maps2d/valdoria.webp).

export const MODELS = [
  // cidade
  'blacksmith', 'tavern', 'home_a', 'home_b', 'well', 'market',
  'tree_a', 'tree_b', 'trees_small', 'rock',
  'barrel', 'crate', 'sack', 'wheelbarrow', 'weaponrack', 'bucket', 'lumber', 'fence',
  // interiores
  'floor_wood', 'floor_stone', 'wall', 'wall_window', 'wall_shelves', 'wall_doorway',
  'table_long', 'table_medium', 'chair', 'stool', 'keg', 'barrel_large', 'barrel_stack',
  'shelves', 'candle', 'torch_wall', 'chest', 'sword_shield', 'crates', 'box_stack', 'banner', 'pillar',
  // capital
  'castle', 'church', 'tower_a', 'tower_b', 'barracks', 'archery', 'windmill', 'watermill', 'lumbermill',
  'tavern_red', 'blacksmith_blue', 'market_blue', 'market_green', 'market_yellow',
  'home_a_blue', 'home_a_red', 'home_a_green', 'home_b_blue', 'home_b_red', 'home_b_yellow', 'well_red',
  'stage', 'grain', 'scaffolding', 'bridge', 'city_wall', 'city_gate', 'fence_stone',
  'tent', 'flag_blue', 'flag_red', 'target', 'crate_long', 'stone_pile', 'pallet',
  'trees_medium', 'trees_large', 'mountain_a', 'mountain_b', 'hills_a', 'hills_b', 'waterlily',
  // interiores da capital
  'bed', 'bed_floor', 'pillar_deco', 'column', 'banner_blue', 'banner_shield', 'shelf_candles', 'table_feast',
  'chest_gold', 'coins', 'plate_stack', 'wall_arched', 'box_large', 'barrel_small',
] as const

export const CHARACTERS = ['knight', 'mage', 'rogue', 'barbarian', 'rogue_hooded', 'elfa'] as const

export type ModelId = (typeof MODELS)[number]
/** Bonecos de pixel art (NPCs e personagens sem imagem própria). */
export type CharacterId = (typeof CHARACTERS)[number]

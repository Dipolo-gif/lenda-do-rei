import { PERSON_HEIGHT } from './scale'
// ─── Catálogo de modelos 3D ──────────────────────────────────────────
// Modelos da KayKit (Kay Lousberg, licença CC0) em public/models.
// Gerados por tools/prep-models.mjs (converte para .glb e poda animações).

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

/**
 * Altura de cada personagem no arquivo original (para todos ficarem do tamanho certo).
 * Os KayKit são "chibi" (~2,3); a Elfa é um modelo enviado pelo usuário, em proporção real.
 */
export const CHARACTER_NATIVE_HEIGHT: Record<CharacterId, number> = {
  knight: 2.3, mage: 2.3, rogue: 2.3, barbarian: 2.3, rogue_hooded: 2.3,
  elfa: 1.71,
}

/** Personagens de proporção real ficam um pouco mais altos que os chibis. */
export const CHARACTER_HEIGHT_BONUS: Partial<Record<CharacterId, number>> = {} // todos com 2 m

export type ModelId = (typeof MODELS)[number]
export type CharacterId = (typeof CHARACTERS)[number]

/** URL relativa: funciona em qualquer pasta onde o site for publicado. */
// VITE_MODEL_EXT=json → usa a versão glTF-JSON (para hospedagens que não servem .glb)
const EXT = import.meta.env.VITE_MODEL_EXT ?? 'glb'
export const modelUrl = (id: ModelId | CharacterId) => `${import.meta.env.BASE_URL}models/${id}.${EXT}`

/** Altura (em casas) de um personagem no tabuleiro. */
export const CHARACTER_HEIGHT = PERSON_HEIGHT

// Converte os modelos KayKit escolhidos para .glb, poda animações e mede tamanhos.
import { NodeIO } from '@gltf-transform/core'
import { prune, dedup } from '@gltf-transform/functions'
import { getBounds } from '@gltf-transform/core'
import path from 'node:path'
import fs from 'node:fs'

// Uso: clone os repositórios KayKit (Medieval Hexagon, Dungeon Remastered,
// Character Pack Adventures) em KK e rode: node tools/prep-models.mjs public/models
const KK = process.env.KK ?? '/home/claude/kk'
const HEX = `${KK}/KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf`
const DUN = `${KK}/KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf`
const CHR = `${KK}/KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf`
const OUT = process.argv[2]

const pick = {
  // cidade
  blacksmith: `${HEX}/buildings/red/building_blacksmith_red.gltf`,
  tavern: `${HEX}/buildings/blue/building_tavern_blue.gltf`,
  home_a: `${HEX}/buildings/yellow/building_home_A_yellow.gltf`,
  home_b: `${HEX}/buildings/green/building_home_B_green.gltf`,
  well: `${HEX}/buildings/blue/building_well_blue.gltf`,
  market: `${HEX}/buildings/red/building_market_red.gltf`,
  tree_a: `${HEX}/decoration/nature/tree_single_A.gltf`,
  tree_b: `${HEX}/decoration/nature/tree_single_B.gltf`,
  trees_small: `${HEX}/decoration/nature/trees_A_small.gltf`,
  rock: `${HEX}/decoration/nature/rock_single_A.gltf`,
  cloud_big: `${HEX}/decoration/nature/cloud_big.gltf`,
  cloud_small: `${HEX}/decoration/nature/cloud_small.gltf`,
  barrel: `${HEX}/decoration/props/barrel.gltf`,
  crate: `${HEX}/decoration/props/crate_A_big.gltf`,
  sack: `${HEX}/decoration/props/sack.gltf`,
  wheelbarrow: `${HEX}/decoration/props/wheelbarrow.gltf`,
  weaponrack: `${HEX}/decoration/props/weaponrack.gltf`,
  bucket: `${HEX}/decoration/props/bucket_water.gltf`,
  lumber: `${HEX}/decoration/props/resource_lumber.gltf`,
  fence: `${HEX}/buildings/neutral/fence_wood_straight.gltf`,
  // interiores
  floor_wood: `${DUN}/floor_wood_large.gltf.glb`,
  floor_stone: `${DUN}/floor_tile_large.gltf.glb`,
  wall: `${DUN}/wall.gltf.glb`,
  wall_window: `${DUN}/wall_window_open.gltf.glb`,
  wall_shelves: `${DUN}/wall_shelves.gltf.glb`,
  wall_doorway: `${DUN}/wall_doorway.glb`,
  table_long: `${DUN}/table_long_decorated_A.gltf.glb`,
  table_medium: `${DUN}/table_medium_tablecloth_decorated_B.gltf.glb`,
  chair: `${DUN}/chair.gltf.glb`,
  stool: `${DUN}/stool.gltf.glb`,
  keg: `${DUN}/keg_decorated.gltf.glb`,
  barrel_large: `${DUN}/barrel_large.gltf.glb`,
  barrel_stack: `${DUN}/barrel_small_stack.gltf.glb`,
  shelves: `${DUN}/shelves.gltf.glb`,
  candle: `${DUN}/candle_triple.gltf.glb`,
  torch_wall: `${DUN}/torch_mounted.gltf.glb`,
  chest: `${DUN}/chest.glb`,
  sword_shield: `${DUN}/sword_shield.gltf.glb`,
  crates: `${DUN}/crates_stacked.gltf.glb`,
  box_stack: `${DUN}/box_stacked.gltf.glb`,
  banner: `${DUN}/banner_patternA_red.gltf.glb`,
  pillar: `${DUN}/pillar.gltf.glb`,
  // capital (mais prédios e cores)
  castle: `${HEX}/buildings/blue/building_castle_blue.gltf`,
  church: `${HEX}/buildings/yellow/building_church_yellow.gltf`,
  tower_a: `${HEX}/buildings/blue/building_tower_A_blue.gltf`,
  tower_b: `${HEX}/buildings/red/building_tower_B_red.gltf`,
  barracks: `${HEX}/buildings/red/building_barracks_red.gltf`,
  archery: `${HEX}/buildings/green/building_archeryrange_green.gltf`,
  windmill: `${HEX}/buildings/yellow/building_windmill_yellow.gltf`,
  watermill: `${HEX}/buildings/blue/building_watermill_blue.gltf`,
  lumbermill: `${HEX}/buildings/green/building_lumbermill_green.gltf`,
  tavern_red: `${HEX}/buildings/red/building_tavern_red.gltf`,
  blacksmith_blue: `${HEX}/buildings/blue/building_blacksmith_blue.gltf`,
  market_blue: `${HEX}/buildings/blue/building_market_blue.gltf`,
  market_green: `${HEX}/buildings/green/building_market_green.gltf`,
  market_yellow: `${HEX}/buildings/yellow/building_market_yellow.gltf`,
  home_a_blue: `${HEX}/buildings/blue/building_home_A_blue.gltf`,
  home_a_red: `${HEX}/buildings/red/building_home_A_red.gltf`,
  home_a_green: `${HEX}/buildings/green/building_home_A_green.gltf`,
  home_b_blue: `${HEX}/buildings/blue/building_home_B_blue.gltf`,
  home_b_red: `${HEX}/buildings/red/building_home_B_red.gltf`,
  home_b_yellow: `${HEX}/buildings/yellow/building_home_B_yellow.gltf`,
  well_red: `${HEX}/buildings/red/building_well_red.gltf`,
  stage: `${HEX}/buildings/neutral/building_stage_A.gltf`,
  grain: `${HEX}/buildings/neutral/building_grain.gltf`,
  scaffolding: `${HEX}/buildings/neutral/building_scaffolding.gltf`,
  bridge: `${HEX}/buildings/neutral/building_bridge_A.gltf`,
  city_wall: `${HEX}/buildings/neutral/wall_straight.gltf`,
  city_gate: `${HEX}/buildings/neutral/wall_straight_gate.gltf`,
  city_corner: `${HEX}/buildings/neutral/wall_corner_A_outside.gltf`,
  fence_stone: `${HEX}/buildings/neutral/fence_stone_straight.gltf`,
  tent: `${HEX}/decoration/props/tent.gltf`,
  flag_blue: `${HEX}/decoration/props/flag_blue.gltf`,
  flag_red: `${HEX}/decoration/props/flag_red.gltf`,
  target: `${HEX}/decoration/props/target.gltf`,
  crate_long: `${HEX}/decoration/props/crate_long_A.gltf`,
  stone_pile: `${HEX}/decoration/props/resource_stone.gltf`,
  pallet: `${HEX}/decoration/props/pallet.gltf`,
  trees_medium: `${HEX}/decoration/nature/trees_B_medium.gltf`,
  trees_large: `${HEX}/decoration/nature/trees_A_large.gltf`,
  mountain_a: `${HEX}/decoration/nature/mountain_A_grass_trees.gltf`,
  mountain_b: `${HEX}/decoration/nature/mountain_B_grass_trees.gltf`,
  hills_a: `${HEX}/decoration/nature/hills_A_trees.gltf`,
  hills_b: `${HEX}/decoration/nature/hills_B_trees.gltf`,
  waterlily: `${HEX}/decoration/nature/waterlily_A.gltf`,
  // interiores extras
  bed: `${DUN}/bed_decorated.gltf.glb`,
  bed_floor: `${DUN}/bed_floor.gltf.glb`,
  pillar_deco: `${DUN}/pillar_decorated.gltf.glb`,
  column: `${DUN}/column.gltf.glb`,
  banner_blue: `${DUN}/banner_patternA_blue.gltf.glb`,
  banner_shield: `${DUN}/banner_shield_red.gltf.glb`,
  shelf_candles: `${DUN}/shelf_small_candles.gltf.glb`,
  table_feast: `${DUN}/table_long_tablecloth_decorated_A.gltf.glb`,
  chest_gold: `${DUN}/chest_gold.glb`,
  coins: `${DUN}/coin_stack_large.gltf.glb`,
  plate_stack: `${DUN}/plate_stack.gltf.glb`,
  wall_arched: `${DUN}/wall_archedwindow_open.gltf.glb`,
  box_large: `${DUN}/box_large.gltf.glb`,
  barrel_small: `${DUN}/barrel_small.gltf.glb`,
  // personagens
  knight: `${CHR}/Knight.glb`,
  mage: `${CHR}/Mage.glb`,
  rogue: `${CHR}/Rogue.glb`,
  barbarian: `${CHR}/Barbarian.glb`,
  rogue_hooded: `${CHR}/Rogue_Hooded.glb`,
}
const KEEP_ANIMS = new Set(['Idle', 'Walking_A', 'Cheer', 'Interact'])

const io = new NodeIO()
const report = {}
for (const [name, file] of Object.entries(pick)) {
  const doc = await io.read(file)
  const root = doc.getRoot()
  if (root.listAnimations().length) {
    for (const a of root.listAnimations()) {
      if (KEEP_ANIMS.has(a.getName())) continue
      // descarta só sampler/canal; o prune() remove os accessors órfãos
      // (accessors de tempo podem ser compartilhados com animações mantidas)
      for (const s of a.listSamplers()) s.dispose()
      for (const c of a.listChannels()) c.dispose()
      a.dispose()
    }
  }
  await doc.transform(prune(), dedup())
  const b = getBounds(root.listScenes()[0])
  report[name] = { min: b.min.map((v) => +v.toFixed(3)), max: b.max.map((v) => +v.toFixed(3)), anims: root.listAnimations().map((a) => a.getName()) }
  await io.write(path.join(OUT, `${name}.glb`), doc)
}
fs.writeFileSync(path.join(OUT, '_bounds.json'), JSON.stringify(report, null, 1))
console.log('ok', Object.keys(report).length)

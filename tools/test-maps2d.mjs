/** Run from the project root with node tools/test-maps2d.mjs. No Firebase connection. */
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { positionOnPath } from '../src/maps2d/board.mjs'

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { SCENES, INITIAL_TOKENS } = await vite.ssrLoadModule('/src/data/scenes.ts')
  const { checkMove, freeCellNear, pathLength, WALK_SPEED } = await vite.ssrLoadModule('/src/lib/rules.ts')
  const { visibleTo } = await vite.ssrLoadModule('/src/store/useGame.ts')
  const { blockedCells, inBounds, key } = await vite.ssrLoadModule('/src/lib/grid.ts')
  const hero = INITIAL_TOKENS.find(t => t.ownerId === 'A')
  const others = Object.fromEntries(INITIAL_TOKENS.filter(t => t !== hero).map(t => [t.id,t]))
  const viewer = { kind:'player', playerId:'A' }
  assert.equal(visibleTo(viewer,{...hero,hidden:true,ownerId:'B'}),false)
  assert.equal(visibleTo(viewer,{...hero,hidden:true}),true)
  assert.equal(visibleTo({kind:'gm'},{...hero,hidden:true}),true)
  let count = 0
  for (const scene of Object.values(SCENES)) {
    for (const portal of scene.portals) {
      if (portal.local) continue // porta interna (mesmo mapa): não é uma ida e volta
      const target = SCENES[portal.targetScene]
      assert.ok(target,portal.id)
      const back = target.portals.find(p=>!p.local && p.targetScene===scene.id)
      assert.ok(back,portal.id+' has no return')
      const pos = freeCellNear(others, target, portal.spawn, hero.id)
      assert.ok(inBounds(pos,target) && !blockedCells(target).has(key(pos)),portal.id)
      assert.ok(!target.portals.some(p=>key(p.at)===key(pos)),portal.id)
      const group = {...others,[hero.id]:{...hero,sceneId:target.id,pos}}
      const result = checkMove(group,target,hero.id,back.at)
      assert.equal(result.ok,true,portal.id+' return path')
      assert.equal(result.portal.id,back.id)
      const ms = 1000*pathLength(result.path)/WALK_SPEED
      assert.deepEqual(positionOnPath(result.path,ms+1,WALK_SPEED),back.at)
      assert.equal(checkMove(group,target,hero.id,{x:-1,y:-1}).ok,false)
      assert.notEqual(key(freeCellNear(group,target,pos,'another')),key(pos))
      count++
    }
  }
  assert.ok(Object.keys(SCENES).length>0)
  console.log(Object.keys(SCENES).length+' maps, '+count+' portal routes OK')
} finally {
  await vite.close()
}

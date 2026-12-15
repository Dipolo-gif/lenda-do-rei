import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ModelId } from '../lib/catalog'
import { useModel } from '../lib/models'
import { TILE, gridToWorld, key } from '../lib/grid'
import type { Scene } from '../types'

const SLAB_H = 0.8

/** Piso + "ilha" do diorama. */
export function Floor({ scene }: { scene: Scene }) {
  const m = scene.margin
  return (
    <group>
      {scene.ground.kind === 'grass' ? <Grass scene={scene} /> : <ModelTiles scene={scene} model={scene.ground.model} />}
      {scene.water?.length ? <Water scene={scene} /> : null}
      <mesh position={[0, -0.1 - SLAB_H / 2, 0]} receiveShadow>
        <boxGeometry args={[(scene.width + m * 2) * TILE + 0.3, SLAB_H, (scene.depth + m * 2) * TILE + 0.3]} />
        <meshStandardMaterial color={scene.base} roughness={1} />
      </mesh>
    </group>
  )
}

/**
 * Gramado: UM InstancedMesh para todas as casas (1 draw call).
 * Casas jogáveis têm uma fresta (vira a linha do grid); a borda decorativa não.
 */
function Grass({ scene }: { scene: Scene }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const g = scene.ground as Extract<Scene['ground'], { kind: 'grass' }>
  const m = scene.margin
  const count = (scene.width + m * 2) * (scene.depth + m * 2)
  const paths = useMemo(() => new Set((scene.paths ?? []).map(key)), [scene])
  const water = useMemo(() => new Set((scene.water ?? []).map(key)), [scene])

  useLayoutEffect(() => {
    const mesh = ref.current!
    const mat = new THREE.Matrix4()
    const c = new THREE.Color()
    const ca = new THREE.Color(g.a)
    const cb = new THREE.Color(g.b)
    const cp = new THREE.Color(g.path)
    let i = 0
    for (let y = -m; y < scene.depth + m; y++)
      for (let x = -m; x < scene.width + m; x++) {
        const inside = x >= 0 && y >= 0 && x < scene.width && y < scene.depth
        const [wx, , wz] = gridToWorld({ x, y }, scene)
        const noise = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
        const n = noise - Math.floor(noise) // 0..1 "aleatório" fixo por casa
        const isPath = paths.has(key({ x, y }))
        const isWater = water.has(key({ x, y }))
        const gap = inside ? 0.965 : 1.001
        // embaixo da água o "gramado" vira o leito do rio (mais baixo e escuro)
        const h = isWater ? 0.02 : inside ? 0.1 : 0.1 + n * 0.04
        mat.compose(
          new THREE.Vector3(wx, -0.1 + h / 2, wz),
          new THREE.Quaternion(),
          new THREE.Vector3(gap, h / 0.1, gap),
        )
        mesh.setMatrixAt(i, mat)
        if (isWater) c.set('#3c5a4a')
        else if (isPath) c.copy(cp).offsetHSL(0, 0, (n - 0.5) * 0.05)
        else c.copy((x + y) % 2 ? ca : cb).offsetHSL((n - 0.5) * 0.02, 0, (n - 0.5) * 0.05 - (inside ? 0 : 0.06))
        mesh.setColorAt(i, c)
        i++
      }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [scene, g, m, paths, water])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} receiveShadow>
      <boxGeometry args={[TILE, 0.1, TILE]} />
      <meshStandardMaterial roughness={0.95} />
    </instancedMesh>
  )
}

/** Água: uma lâmina azul semitransparente sobre o leito, com um leve brilho que ondula. */
function Water({ scene }: { scene: Scene }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const cells = scene.water ?? []
  useLayoutEffect(() => {
    const mesh = ref.current!
    const m = new THREE.Matrix4()
    cells.forEach((c, i) => {
      const [x, , z] = gridToWorld(c, scene)
      mesh.setMatrixAt(i, m.makeTranslation(x, -0.04, z))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [cells, scene])
  useFrame(({ clock }) => {
    if (mat.current) mat.current.emissiveIntensity = 0.12 + Math.sin(clock.elapsedTime * 1.3) * 0.04
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cells.length]} receiveShadow>
      <boxGeometry args={[1.002, 0.04, 1.002]} />
      <meshStandardMaterial
        ref={mat}
        color="#3f93d8"
        emissive="#6fc3ff"
        emissiveIntensity={0.12}
        roughness={0.12}
        metalness={0.15}
        transparent
        opacity={0.88}
      />
    </instancedMesh>
  )
}

/**
 * Piso de modelo (madeira/pedra): para cada malha do .glb cria UM InstancedMesh
 * com uma cópia por casa. 63 casas = poucos draw calls.
 */
function ModelTiles({ scene, model }: { scene: Scene; model: ModelId }) {
  const { scene: gltf } = useModel(model)

  const parts = useMemo(() => {
    gltf.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(gltf)
    const size = box.getSize(new THREE.Vector3())
    const s = TILE / Math.max(size.x, size.z)
    const out: { geo: THREE.BufferGeometry; mat: THREE.Material; local: THREE.Matrix4 }[] = []
    gltf.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      // escala para 1 casa e encaixa o topo do piso em y = 0
      const local = new THREE.Matrix4()
        .makeScale(s, s, s)
        .premultiply(new THREE.Matrix4().makeTranslation(0, -box.max.y * s, 0))
        .multiply(mesh.matrixWorld)
      out.push({ geo: mesh.geometry, mat: mesh.material as THREE.Material, local })
    })
    return out
  }, [gltf])

  return (
    <>
      {parts.map((p, i) => (
        <TileInstances key={i} part={p} scene={scene} />
      ))}
    </>
  )
}

function TileInstances({
  part,
  scene,
}: {
  part: { geo: THREE.BufferGeometry; mat: THREE.Material; local: THREE.Matrix4 }
  scene: Scene
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = scene.width * scene.depth
  useLayoutEffect(() => {
    const mesh = ref.current!
    const m = new THREE.Matrix4()
    let i = 0
    for (let y = 0; y < scene.depth; y++)
      for (let x = 0; x < scene.width; x++) {
        const [wx, , wz] = gridToWorld({ x, y }, scene)
        // gira cada placa em 0/90/180/270° para quebrar a repetição
        const turn = ((x * 7 + y * 13) % 4) * (Math.PI / 2)
        m.makeRotationY(turn).premultiply(new THREE.Matrix4().makeTranslation(wx, 0, wz)).multiply(part.local)
        mesh.setMatrixAt(i++, m)
      }
    mesh.instanceMatrix.needsUpdate = true
  }, [scene, part])
  return <instancedMesh ref={ref} args={[part.geo, part.mat, count]} receiveShadow />
}

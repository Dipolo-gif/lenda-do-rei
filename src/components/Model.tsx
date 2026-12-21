import { BUILDING_STRETCH, isBuilding } from '../lib/scale'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { ModelId } from '../lib/catalog'
import { useModel } from '../lib/models'
import type { Rot } from '../types'

type Props = {
  id: ModelId
  w?: number
  d?: number
  rot?: Rot
  fill?: number
  /** força uma escala fixa em vez de "caber na área" */
  scale?: number
}

/**
 * Um modelo .glb do catálogo, centralizado e escalado para caber em w×d casas.
 * O useModel guarda o arquivo em cache: a geometria é COMPARTILHADA entre
 * todas as cópias e entre cenas (por isso trocar de cena é instantâneo).
 */
export function Model({ id, w = 1, d = 1, rot = 0, fill = 0.92, scale }: Props) {
  const { scene } = useModel(id)

  const { obj, s, offset } = useMemo(() => {
    const obj = scene.clone(true)
    obj.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
      }
    })
    const box = new THREE.Box3().setFromObject(scene)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    // girando 90°, a largura do modelo vira profundidade
    const sx = rot % 2 ? size.z : size.x
    const sz = rot % 2 ? size.x : size.z
    const s = scale ?? Math.min((w * fill) / sx, (d * fill) / sz)
    return { obj, s, offset: [-center.x, -box.min.y, -center.z] as [number, number, number] }
  }, [scene, w, d, rot, fill, scale])

  return (
    <group rotation={[0, (rot * Math.PI) / 2, 0]} scale={[s, s * (isBuilding(id) ? BUILDING_STRETCH : 1), s]}>
      <primitive object={obj} position={offset} />
    </group>
  )
}

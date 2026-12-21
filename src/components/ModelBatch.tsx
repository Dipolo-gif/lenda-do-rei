import { BUILDING_STRETCH, isBuilding } from '../lib/scale'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ModelId } from '../lib/catalog'
import { gridToWorld } from '../lib/grid'
import { useModel } from '../lib/models'
import type { Piece, Scene } from '../types'

type ModelPiece = Extract<Piece, { kind: 'model' }>

/**
 * Desenha TODAS as cópias de um mesmo modelo de uma vez (InstancedMesh).
 * 200 árvores = 1 chamada de desenho por parte da árvore, em vez de 200.
 * É isso que deixa a capital (centenas de peças) leve no navegador.
 */
export function ModelBatches({ pieces, scene }: { pieces: ModelPiece[]; scene: Scene }) {
  const groups = useMemo(() => {
    const g = new Map<ModelId, ModelPiece[]>()
    for (const p of pieces) g.set(p.model, [...(g.get(p.model) ?? []), p])
    return [...g.entries()]
  }, [pieces])
  return (
    <>
      {groups.map(([id, list]) => (
        <Batch key={id} id={id} pieces={list} scene={scene} />
      ))}
    </>
  )
}

/** Mesma conta do <Model>: escala para caber em w×d, centraliza, apoia no chão, gira. */
export function pieceMatrix(piece: ModelPiece, scene: Scene, box: THREE.Box3) {
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const w = piece.w ?? 1
  const d = piece.d ?? 1
  const rot = piece.rot ?? 0
  const fill = piece.fill ?? 0.92
  const sx = rot % 2 ? size.z : size.x
  const sz = rot % 2 ? size.x : size.z
  const s = piece.scale ?? Math.min((w * fill) / sx, (d * fill) / sz)
  const [ax, , az] = gridToWorld(piece.at, scene)
  return new THREE.Matrix4()
    .makeTranslation(ax + (w - 1) / 2, piece.y ?? 0, az + (d - 1) / 2)
    .multiply(new THREE.Matrix4().makeRotationY((rot * Math.PI) / 2))
    .multiply(new THREE.Matrix4().makeScale(s, s * (isBuilding(piece.model) ? BUILDING_STRETCH : 1), s))
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z))
}

function Batch({ id, pieces, scene }: { id: ModelId; pieces: ModelPiece[]; scene: Scene }) {
  const { scene: gltf } = useModel(id)

  const parts = useMemo(() => {
    gltf.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(gltf)
    const placed = pieces.map((p) => pieceMatrix(p, scene, box))
    const out: { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] }[] = []
    gltf.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      out.push({
        geo: mesh.geometry,
        mat: mesh.material as THREE.Material,
        matrices: placed.map((m) => m.clone().multiply(mesh.matrixWorld)),
      })
    })
    return out
  }, [gltf, pieces, scene])

  return (
    <>
      {parts.map((p, i) => (
        <Instances key={i} geo={p.geo} mat={p.mat} matrices={p.matrices} />
      ))}
    </>
  )
}

function Instances({ geo, mat, matrices }: { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere() // para o corte por câmera considerar todas as cópias
  }, [matrices])
  return <instancedMesh ref={ref} args={[geo, mat, matrices.length]} castShadow receiveShadow />
}

import type * as THREE from 'three'

// ─── Rótulos HTML por cima do 3D ─────────────────────────────────────
// Objetos 3D se registram aqui como "âncoras"; uma camada HTML única
// (ui/LabelsLayer) projeta cada âncora na tela a cada frame.
// Mais leve que um <Html> por objeto e sem bugs de montagem.

export const screen2D = new Map<string, { x: number; y: number }>()
export const anchors = new Map<string, THREE.Object3D>()
export const view: { camera: THREE.Camera | null; canvas: HTMLCanvasElement | null } = { camera: null, canvas: null }

/** Ref-callback para registrar uma âncora: <group ref={anchorRef('token:x')} /> */
export function anchorRef(id: string) {
  return (obj: THREE.Object3D | null) => {
    if (obj) anchors.set(id, obj)
    else anchors.delete(id)
  }
}

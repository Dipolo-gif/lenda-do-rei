import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { SCENES } from '../data/scenes'
import { gridToWorld } from '../lib/grid'
import { view } from '../lib/labels'
import { checkMove } from '../lib/rules'
import { useGame } from '../store/useGame'
import type { GridPos } from '../types'

/** Ponte entre o 3D e o resto: câmera p/ rótulos + helpers de teste (?debug). */
export function Bridge() {
  const { camera, gl } = useThree()
  // Compartilha câmera/canvas com a camada de rótulos HTML.
  useEffect(() => {
    view.camera = camera
    view.canvas = gl.domElement
  }, [camera, gl])

  useEffect(() => {
    if (!location.search.includes('debug')) return
    const screenOf = (sceneId: string, p: GridPos) => {
      const v = new THREE.Vector3(...gridToWorld(p, SCENES[sceneId])).setY(0.3).project(camera)
      const r = gl.domElement.getBoundingClientRect()
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }
    }
    ;(window as unknown as Record<string, unknown>).__vtt = { game: useGame, screenOf, checkMove, SCENES }
  }, [camera, gl])
  return null
}

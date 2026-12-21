import { Line } from '@react-three/drei'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { useShallow } from 'zustand/react/shallow'
import { gridToWorld, worldToGrid } from '../lib/grid'
import { anchorRef } from '../lib/labels'
import { useGame } from '../store/useGame'
import type { Scene } from '../types'

/**
 * Plano invisível no chão que recebe os cliques das ferramentas
 * (régua e ping). No modo "mover" ele não faz nada.
 */
export function GroundInput({ scene }: { scene: Scene }) {
  const tool = useGame((s) => s.tool)
  const setRuler = useGame((s) => s.setRuler)
  const ping = useGame((s) => s.ping)
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null
  const { camera, gl } = useThree()
  const size = Math.max(scene.width, scene.depth) + scene.margin * 2 + 4

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return
    const placing = useGame.getState().placing
    if (placing) {
      e.stopPropagation()
      useGame.getState().placeAt(scene.id, worldToGrid(e.point.x, e.point.z, scene))
      return
    }
    if (tool === 'move') {
      // clique no chão fecha o menu do token
      if (useGame.getState().menuTokenId) useGame.setState({ menuTokenId: null })
      return
    }
    e.stopPropagation()
    const p = e.point
    if (tool === 'ping') {
      ping(scene.id, p.x, p.z)
      return
    }
    // régua: arrasta do ponto inicial até o final
    const from = worldToGrid(p.x, p.z, scene)
    setRuler({ sceneId: scene.id, from, to: from })
    if (controls) controls.enabled = false
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const rc = new THREE.Raycaster()
    const hit = new THREE.Vector3()
    const move = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      const ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
      rc.setFromCamera(ndc, camera)
      if (rc.ray.intersectPlane(plane, hit)) setRuler({ sceneId: scene.id, from, to: worldToGrid(hit.x, hit.z, scene) })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (controls) controls.enabled = true
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} onPointerDown={onDown}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

/** Distância no grid: diagonal conta como 1 casa (regra simples de D&D 5e). 1 casa = 1,5 m. */
export function gridDistance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
}

/** Linha da régua com bolinhas nas pontas. O texto da distância fica no LabelsLayer. */
export function RulerView({ scene }: { scene: Scene }) {
  const ruler = useGame((s) => s.ruler)
  if (!ruler || ruler.sceneId !== scene.id) return null
  const a = gridToWorld(ruler.from, scene)
  const b = gridToWorld(ruler.to, scene)
  const pts: [number, number, number][] = [
    [a[0], 0.06, a[2]],
    [b[0], 0.06, b[2]],
  ]
  return (
    <group>
      <Line points={pts} color="#e9d39a" lineWidth={4} dashed dashSize={0.25} gapSize={0.15} />
      {[a, b].map((p, i) => (
        <mesh key={i} position={[p[0], 0.05, p[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.18, 0.28, 24]} />
          <meshBasicMaterial color="#e9d39a" toneMapped={false} />
        </mesh>
      ))}
      <group position={[b[0], 0.6, b[2]]} ref={anchorRef('ruler:end')} />
    </group>
  )
}

/** Pings: anéis que crescem e somem no ponto clicado (cor de quem pingou). */
export function PingsView({ scene }: { scene: Scene }) {
  const pings = useGame(useShallow((s) => s.pings.filter((p) => p.sceneId === scene.id)))
  return (
    <>
      {pings.map((p) => (
        <PingRing key={p.id} x={p.x} z={p.z} color={p.color} t0={p.t} />
      ))}
    </>
  )
}

function PingRing({ x, z, color, t0 }: { x: number; z: number; color: string; t0: number }) {
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const pin = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const t = (performance.now() - t0) / 1000
    rings.current.forEach((r, i) => {
      if (!r) return
      const k = ((t * 1.2 + i * 0.33) % 1) // três ondas defasadas
      r.scale.setScalar(0.3 + k * 1.6)
      ;(r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * Math.max(0, 1 - t / 2.5)
    })
    if (pin.current) pin.current.position.y = 0.9 + Math.abs(Math.sin(t * 5)) * 0.25 * Math.max(0, 1 - t / 1.5)
  })
  return (
    <group position={[x, 0.05, z]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m }} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.5, 40]} />
          <meshBasicMaterial color={color} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
      <mesh ref={pin} position={[0, 0.9, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.16, 0.42, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  )
}

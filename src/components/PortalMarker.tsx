import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'
import { gridToWorld } from '../lib/grid'
import { anchorRef } from '../lib/labels'
import type { Portal, Scene } from '../types'

/** Anel brilhante no chão. A plaquinha (com quem está do outro lado) fica no LabelsLayer. */
export function PortalMarker({ portal, scene }: { portal: Portal; scene: Scene }) {
  const ring = useRef<THREE.Mesh>(null)
  const [x, , z] = gridToWorld(portal.at, scene)

  useFrame(({ clock }) => {
    const m = ring.current
    if (!m) return
    const k = 1 + Math.sin(clock.elapsedTime * 3) * 0.06
    m.scale.set(k, k, 1)
  })

  return (
    <group position={[x, 0.012, z]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.44, 32]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffb703" emissiveIntensity={1.4} transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color="#ffd166" transparent opacity={0.18} />
      </mesh>
      <group position={[0, 0.25, 0]} ref={anchorRef(`portal:${portal.id}`)} />
    </group>
  )
}

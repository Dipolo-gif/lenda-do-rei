import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'

type Props = {
  position: [number, number, number]
  color: string
  intensity: number
  distance: number
  /** quanto a chama tremula (0 = luz fixa) */
  amount?: number
}

/** Luz pontual que tremula como fogo (soma de senos = barato e sem padrão óbvio). */
export function FlickerLight({ position, color, intensity, distance, amount = 0.18 }: Props) {
  const ref = useRef<THREE.PointLight>(null)
  const seed = useRef(Math.random() * 100)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed.current
    const f = Math.sin(t * 9.1) * 0.5 + Math.sin(t * 13.7 + 1.3) * 0.3 + Math.sin(t * 23.3 + 2.1) * 0.2
    if (ref.current) ref.current.intensity = intensity * (1 + f * amount)
  })
  return <pointLight ref={ref} position={position} color={color} intensity={intensity} distance={distance} decay={1.6} />
}

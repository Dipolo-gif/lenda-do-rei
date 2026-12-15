import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { gridToWorld } from '../lib/grid'
import { useGame } from '../store/useGame'
import type { Piece, Scene } from '../types'

/** Quantas luzes de verdade existem ao mesmo tempo (o resto é só o brilho da lanterna). */
const MAX_LIGHTS = 8

/**
 * Todos os lampiões da cena:
 * - poste, lanterna e chapéu desenhados em lote (3 chamadas de desenho para 100 lampiões);
 * - à noite, só os 8 lampiões mais perto do centro da tela ganham luz de verdade.
 *   Cada luz pesa em TODOS os objetos da tela, então isso é o que mantém a cidade leve.
 */
export function LampSystem({ lamps, scene }: { lamps: Extract<Piece, { kind: 'lamp' }>[]; scene: Scene }) {
  const night = useGame((s) => s.night)
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null
  const pos = useMemo(() => lamps.map((l) => new THREE.Vector3(...gridToWorld(l.at, scene))), [lamps, scene])

  const pole = useRef<THREE.InstancedMesh>(null)
  const lantern = useRef<THREE.InstancedMesh>(null)
  const cap = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    pos.forEach((p, i) => {
      pole.current!.setMatrixAt(i, m.makeTranslation(p.x, 0.6, p.z))
      lantern.current!.setMatrixAt(i, m.makeTranslation(p.x, 1.27, p.z))
      cap.current!.setMatrixAt(i, m.makeTranslation(p.x, 1.42, p.z))
    })
    for (const r of [pole, lantern, cap]) {
      r.current!.instanceMatrix.needsUpdate = true
      r.current!.computeBoundingSphere()
    }
  }, [pos])

  // Pool de luzes: a cada ~0,3 s escolhe os lampiões mais próximos do centro da tela.
  const lights = useRef<(THREE.PointLight | null)[]>([])
  const timer = useRef(0)
  useFrame(({ clock }, dt) => {
    if (!night) return
    timer.current -= dt
    const t = clock.elapsedTime
    if (timer.current <= 0) {
      timer.current = 0.3
      const c = controls?.target ?? new THREE.Vector3()
      const nearest = pos
        .map((p, i) => ({ i, d: p.distanceToSquared(c) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, MAX_LIGHTS)
      lights.current.forEach((l, k) => {
        if (!l) return
        const n = nearest[k]
        l.visible = !!n
        if (n) l.position.set(pos[n.i].x, 1.3, pos[n.i].z)
      })
    }
    lights.current.forEach((l, k) => {
      if (l) l.intensity = 5 * (1 + Math.sin(t * 9 + k * 1.7) * 0.05)
    })
  })

  return (
    <group>
      <instancedMesh ref={pole} args={[undefined, undefined, pos.length]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, 1.2, 8]} />
        <meshStandardMaterial color="#3b2b20" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={lantern} args={[undefined, undefined, pos.length]} castShadow>
        <boxGeometry args={[0.2, 0.22, 0.2]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={night ? 3 : 0.15} />
      </instancedMesh>
      <instancedMesh ref={cap} args={[undefined, undefined, pos.length]}>
        <coneGeometry args={[0.18, 0.12, 4]} />
        <meshStandardMaterial color="#2c2018" flatShading />
      </instancedMesh>
      {night &&
        Array.from({ length: Math.min(MAX_LIGHTS, pos.length) }, (_, k) => (
          <pointLight
            key={k}
            ref={(l) => {
              lights.current[k] = l
            }}
            color="#ffb45e"
            intensity={5}
            distance={5.5}
            decay={1.6}
            visible={false}
          />
        ))}
    </group>
  )
}

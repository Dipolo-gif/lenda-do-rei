import { useAnimations } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { CHARACTER_HEIGHT, CHARACTER_HEIGHT_BONUS, CHARACTER_NATIVE_HEIGHT, type CharacterId } from '../lib/catalog'
import { useModel } from '../lib/models'

/** Estado de movimento lido a cada frame. `celebrate` é um contador: +1 = comemorar. */
export type Motion = { moving: boolean; celebrate: number }

/**
 * Personagem. Se o modelo tem animações (KayKit), troca entre parado / andando /
 * comemorando. Se é estático (ex.: um modelo enviado sem esqueleto), anima por código:
 * respira parado, balança ao andar e dá um pulinho ao comemorar.
 */
export function Character({ id, motion }: { id: CharacterId; motion: React.RefObject<Motion> }) {
  const { scene, animations } = useModel(id)
  const scale = (CHARACTER_HEIGHT * (CHARACTER_HEIGHT_BONUS[id] ?? 1)) / CHARACTER_NATIVE_HEIGHT[id]

  // Cada token precisa da PRÓPRIA cópia (e esqueleto, se tiver) → SkeletonUtils.clone
  const obj = useMemo(() => {
    const o = cloneSkinned(scene)
    o.traverse((c) => {
      const m = c as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.frustumCulled = false // malha com esqueleto às vezes some nas bordas da tela
      }
    })
    return o
  }, [scene])

  return animations.length ? (
    <Rigged obj={obj} animations={animations} motion={motion} scale={scale} />
  ) : (
    <Procedural obj={obj} motion={motion} scale={scale} />
  )
}

type Inner = { obj: THREE.Object3D; motion: React.RefObject<Motion>; scale: number }

function Rigged({ obj, animations, motion, scale }: Inner & { animations: THREE.AnimationClip[] }) {
  const root = useRef<THREE.Group>(null)
  const { actions } = useAnimations(animations, root)
  const current = useRef<string>('')

  const play = (name: string, fade = 0.25, once = false) => {
    const next = actions[name]
    if (!next || current.current === name) return
    const prev = actions[current.current]
    next.reset()
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
    next.clampWhenFinished = once
    next.fadeIn(fade).play()
    prev?.fadeOut(fade)
    current.current = name
  }

  useEffect(() => {
    // começa cada boneco num ponto diferente do "Idle" (não ficam sincronizados)
    const idle = actions.Idle
    if (idle) idle.time = Math.random() * idle.getClip().duration
    play('Idle', 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions])

  const seenCelebrate = useRef(0)
  useFrame(() => {
    const m = motion.current
    if (!m) return
    // `celebrate` é um contador: mudou → comemora uma vez
    if (m.celebrate !== seenCelebrate.current) {
      seenCelebrate.current = m.celebrate
      play('Cheer', 0.2, true)
      setTimeout(() => {
        if (current.current === 'Cheer') play(motion.current?.moving ? 'Walking_A' : 'Idle')
      }, 1600)
      return
    }
    if (current.current === 'Cheer') return
    play(m.moving ? 'Walking_A' : 'Idle')
  })

  return (
    <group ref={root} scale={scale}>
      <primitive object={obj} />
    </group>
  )
}

function Procedural({ obj, motion, scale }: Inner) {
  const body = useRef<THREE.Group>(null)
  const walkT = useRef(0)
  const walkAmt = useRef(0) // 0 = parado, 1 = andando (transição suave)
  const hopStart = useRef(-10)
  const seenCelebrate = useRef(0)
  const seed = useMemo(() => Math.random() * 10, [])

  useFrame(({ clock }, dt) => {
    const g = body.current
    const m = motion.current
    if (!g || !m) return
    const t = clock.elapsedTime + seed
    if (m.celebrate !== seenCelebrate.current) {
      seenCelebrate.current = m.celebrate
      hopStart.current = clock.elapsedTime
    }
    walkAmt.current += ((m.moving ? 1 : 0) - walkAmt.current) * Math.min(1, dt * 8)
    walkT.current += dt * 9 * walkAmt.current
    const w = walkAmt.current

    // parado: respiração leve
    const breathe = Math.sin(t * 2.2) * 0.012 * (1 - w)
    // andando: sobe e desce a cada passo e balança de um lado pro outro
    const bob = Math.abs(Math.sin(walkT.current)) * 0.05 * w
    const sway = Math.sin(walkT.current) * 0.06 * w
    // comemorar: dois pulinhos
    const h = clock.elapsedTime - hopStart.current
    const hop = h < 1.1 ? Math.abs(Math.sin(h * Math.PI * 1.8)) * 0.22 * (1 - h / 1.1) : 0

    g.position.y = (bob + hop) / scale
    g.rotation.z = sway
    g.rotation.x = 0.06 * w // inclina um pouco pra frente ao andar
    g.scale.set(1 - breathe * 0.4, 1 + breathe, 1 - breathe * 0.4)
  })

  return (
    <group scale={scale}>
      <group ref={body}>
        <primitive object={obj} />
      </group>
    </group>
  )
}

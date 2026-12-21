import { PERSON_HEIGHT } from '../lib/scale'
import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Motion } from './Character'
import { camState } from './IsoCamera'

/** Altura do standee no tabuleiro (em casas). */
export const STANDEE_HEIGHT = PERSON_HEIGHT // 2 m

/**
 * Standee: a imagem do personagem em pé, como miniatura de papelão.
 * - sempre vira de frente pra câmera (gira junto quando você gira o mapa);
 * - projeta sombra com o formato do desenho (não um retângulo);
 * - anima por código: respira parado, balança ao andar, pula ao comemorar.
 * Qualquer PNG/WebP com fundo transparente serve.
 */
export function Standee({ src, color, motion }: { src: string; color: string; motion: React.RefObject<Motion> }) {
  const tex = useTexture(src)
  const { w, h, mat, depth } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const img = tex.image as { width: number; height: number }
    const h = STANDEE_HEIGHT
    const w = (h * img.width) / img.height
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 1,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.5, // continua legível mesmo com o sol "de costas"
    })
    // sombra recortada no formato do desenho
    const depth = new THREE.MeshDepthMaterial({ map: tex, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking })
    return { w, h, mat, depth }
  }, [tex])

  const face = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const walkT = useRef(0)
  const walkAmt = useRef(0)
  const hopStart = useRef(-10)
  const seenCelebrate = useRef(0)
  const seed = useMemo(() => Math.random() * 10, [])

  useFrame(({ clock }, dt) => {
    const m = motion.current
    if (!face.current || !body.current || !m) return
    // de frente pra câmera (só gira no eixo vertical, como uma miniatura de verdade)
    face.current.rotation.y = Math.atan2(Math.cos(camState.azimuth), Math.sin(camState.azimuth))

    const t = clock.elapsedTime + seed
    if (m.celebrate !== seenCelebrate.current) {
      seenCelebrate.current = m.celebrate
      hopStart.current = clock.elapsedTime
    }
    walkAmt.current += ((m.moving ? 1 : 0) - walkAmt.current) * Math.min(1, dt * 8)
    walkT.current += dt * 10 * walkAmt.current
    const k = walkAmt.current
    const breathe = Math.sin(t * 2.2) * 0.012 * (1 - k)
    const bob = Math.abs(Math.sin(walkT.current)) * 0.07 * k
    const h2 = clock.elapsedTime - hopStart.current
    const hop = h2 < 1.1 ? Math.abs(Math.sin(h2 * Math.PI * 1.8)) * 0.25 * (1 - h2 / 1.1) : 0
    body.current.position.y = bob + hop
    body.current.rotation.z = Math.sin(walkT.current) * 0.07 * k
    body.current.scale.set(1 - breathe * 0.5, 1 + breathe, 1)
  })

  return (
    <group ref={face}>
      {/* pezinho de papelão + base de plástico */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.33, 0.08, 28]} />
        <meshStandardMaterial color="#1d1b22" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.081, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.3, 28]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
      </mesh>
      <group ref={body} position={[0, 0.06, 0]}>
        <mesh position={[0, h / 2, 0]} material={mat} customDepthMaterial={depth} castShadow>
          <planeGeometry args={[w, h]} />
        </mesh>
      </group>
    </group>
  )
}

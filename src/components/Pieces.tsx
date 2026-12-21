import { INDOOR_WALL_HEIGHT, meters } from '../lib/scale'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'
import { SIDE_NORMAL, gridToWorld } from '../lib/grid'
import type { Piece, Scene, Side } from '../types'
import { camState } from './IsoCamera'
import { FlickerLight } from './FlickerLight'
import { Model } from './Model'

// ─── Peças do cenário ────────────────────────────────────────────────

type P<K extends Piece['kind']> = { piece: Extract<Piece, { kind: K }>; scene: Scene }

/** Centro de uma peça que ocupa w×d casas a partir de `at`. */
function anchor(scene: Scene, at: { x: number; y: number }, w = 1, d = 1): [number, number, number] {
  const [x, , z] = gridToWorld(at, scene)
  return [x + (w - 1) / 2, 0, z + (d - 1) / 2]
}

/** Giro que vira a "frente" (+Z do modelo) para DENTRO da sala. */
const INWARD_ROT: Record<Side, number> = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }

/** A parede está entre a câmera e a sala? (então ela abaixa) */
function facesCamera(side: Side) {
  const [nx, nz] = SIDE_NORMAL[side]
  return nx * Math.cos(camState.azimuth) + nz * Math.sin(camState.azimuth) > 0.2
}

function ModelPiece({ piece, scene }: P<'model'>) {
  const pos = anchor(scene, piece.at, piece.w, piece.d)
  return (
    <group position={[pos[0], piece.y ?? 0, pos[2]]}>
      <Model id={piece.model} w={piece.w} d={piece.d} rot={piece.rot} fill={piece.fill} />
      {piece.model === 'candle' && (
        <FlickerLight position={[0, 0.35, 0]} color="#ffb35c" intensity={1.6} distance={2.6} />
      )}
    </group>
  )
}

const WALL_MODEL = { plain: 'wall', window: 'wall_window', shelves: 'wall_shelves', door: 'wall_doorway', arched: 'wall_arched' } as const
const WALL_CUT = 0.16

/** Parede de interior. Abaixa quando fica entre a câmera e a sala (estilo The Sims). */
function Wall({ piece, scene }: P<'wall'>) {
  const ref = useRef<THREE.Group>(null)
  const [cx, , cz] = gridToWorld(piece.at, scene)
  const [nx, nz] = SIDE_NORMAL[piece.side]
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const goal = facesCamera(piece.side) ? WALL_CUT : 1
    g.scale.y += (goal - g.scale.y) * Math.min(1, dt * 12)
  })
  return (
    <group position={[cx + nx * 0.5, 0, cz + nz * 0.5]} rotation={[0, INWARD_ROT[piece.side], 0]}>
      {/* modelo 4×4 → 1 casa de largura e 3 m de altura; 12% mais comprido para fechar as quinas */}
      <group scale={[1, INDOOR_WALL_HEIGHT, 1]}>
        <group ref={ref} scale={[1.12, 1, 1]}>
          <Model id={WALL_MODEL[piece.variant ?? 'plain']} scale={0.25} />
        </group>
      </group>
    </group>
  )
}

/** Tocha de parede: some (com a luz) quando a parede dela está recortada. */
function Torch({ piece, scene }: P<'torch'>) {
  const ref = useRef<THREE.Group>(null)
  const [cx, , cz] = gridToWorld(piece.at, scene)
  const [nx, nz] = SIDE_NORMAL[piece.side]
  useFrame(() => {
    if (ref.current) ref.current.visible = !facesCamera(piece.side)
  })
  const inset = 0.5 - 0.125
  return (
    <group ref={ref} position={[cx + nx * inset, meters(1.7), cz + nz * inset]} rotation={[0, INWARD_ROT[piece.side], 0]}>
      <Model id="torch_wall" scale={0.42} />
      <FlickerLight position={[0, 0.45, 0.35]} color="#ff9a3c" intensity={4} distance={4.2} />
    </group>
  )
}

/** Forja / lareira (não existe no pacote, então é procedural). */
function Forge({ piece, scene }: P<'forge'>) {
  return (
    <group position={anchor(scene, piece.at)}>
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.64, 0.92]} />
        <meshStandardMaterial color="#6d6660" roughness={1} />
      </mesh>
      <mesh position={[0, 0.66, 0]}>
        <boxGeometry args={[0.62, 0.06, 0.62]} />
        <meshStandardMaterial color="#ff7a1a" emissive="#ff5a00" emissiveIntensity={3} />
      </mesh>
      <mesh position={[0, 1.05, -0.15]} castShadow>
        <boxGeometry args={[0.42, 0.75, 0.42]} />
        <meshStandardMaterial color="#5a534d" roughness={1} />
      </mesh>
      <FlickerLight position={[0, 1.0, 0.35]} color="#ff7f2a" intensity={7} distance={5} amount={0.25} />
    </group>
  )
}

function Anvil({ piece, scene }: P<'anvil'>) {
  return (
    <group position={anchor(scene, piece.at)}>
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.34, 8]} />
        <meshStandardMaterial color="#6b4a30" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.6, 0.16, 0.26]} />
        <meshStandardMaterial color="#3a3d42" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0.34, 0.45, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <coneGeometry args={[0.09, 0.18, 6]} />
        <meshStandardMaterial color="#3a3d42" metalness={0.7} roughness={0.35} />
      </mesh>
    </group>
  )
}

/** Balcão do bar: madeira escura com tampo claro. */
function Counter({ piece, scene }: P<'counter'>) {
  const [x, , z] = anchor(scene, piece.at, piece.w, 1)
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[piece.w - 0.1, 0.8, 0.62]} />
        <meshStandardMaterial color="#6b3f24" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.83, 0]} castShadow receiveShadow>
        <boxGeometry args={[piece.w, 0.07, 0.76]} />
        <meshStandardMaterial color="#a0673d" roughness={0.6} />
      </mesh>
    </group>
  )
}

/** Tapete: plano colorido com borda dourada, rente ao chão. */
function Rug({ piece, scene }: P<'rug'>) {
  const [x, , z] = anchor(scene, piece.at, piece.w, piece.d)
  return (
    <group position={[x, 0.012, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh receiveShadow>
        <planeGeometry args={[piece.w - 0.1, piece.d - 0.1]} />
        <meshStandardMaterial color="#d8b04a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.002]} receiveShadow>
        <planeGeometry args={[piece.w - 0.3, piece.d - 0.3]} />
        <meshStandardMaterial color={piece.color} roughness={0.95} />
      </mesh>
    </group>
  )
}

/** Trono: assento e encosto alto dourados com almofada vermelha. */
function Throne({ piece, scene }: P<'throne'>) {
  const gold = <meshStandardMaterial color="#d4a73a" metalness={0.7} roughness={0.35} />
  return (
    <group position={anchor(scene, piece.at)}>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.95, 0.24, 0.95]} />
        <meshStandardMaterial color="#6d6660" roughness={1} />
      </mesh>
      <mesh position={[0, 0.42, 0.05]} castShadow>
        <boxGeometry args={[0.7, 0.36, 0.6]} />
        {gold}
      </mesh>
      <mesh position={[0, 0.62, 0.05]} castShadow>
        <boxGeometry args={[0.6, 0.06, 0.5]} />
        <meshStandardMaterial color="#9e1b2c" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.05, -0.27]} castShadow>
        <boxGeometry args={[0.7, 1.1, 0.12]} />
        {gold}
      </mesh>
      <mesh position={[0, 1.05, -0.2]}>
        <boxGeometry args={[0.5, 0.8, 0.02]} />
        <meshStandardMaterial color="#9e1b2c" roughness={0.8} />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 1.68, -0.27]} castShadow>
          <sphereGeometry args={[0.07, 12, 8]} />
          {gold}
        </mesh>
      ))}
    </group>
  )
}

/** Banco comprido de madeira (igreja). Frente para o norte. */
function Bench({ piece, scene }: P<'bench'>) {
  const [x, , z] = anchor(scene, piece.at, piece.w, 1)
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.3, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[piece.w - 0.15, 0.08, 0.42]} />
        <meshStandardMaterial color="#7a4a2a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.55, 0.25]} castShadow>
        <boxGeometry args={[piece.w - 0.15, 0.45, 0.07]} />
        <meshStandardMaterial color="#6b3f24" roughness={0.8} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * (piece.w / 2 - 0.15), 0.15, 0.05]} castShadow>
          <boxGeometry args={[0.07, 0.3, 0.38]} />
          <meshStandardMaterial color="#5a3820" />
        </mesh>
      ))}
    </group>
  )
}

export function PieceView({ piece, scene }: { piece: Piece; scene: Scene }) {
  switch (piece.kind) {
    case 'model':
      return <ModelPiece piece={piece} scene={scene} />
    case 'wall':
      return <Wall piece={piece} scene={scene} />
    case 'torch':
      return <Torch piece={piece} scene={scene} />
    case 'rug':
      return <Rug piece={piece} scene={scene} />
    case 'throne':
      return <Throne piece={piece} scene={scene} />
    case 'bench':
      return <Bench piece={piece} scene={scene} />
    case 'lamp': // desenhados pelo LampSystem
    case 'blocker': // invisível
      return null
    case 'forge':
      return <Forge piece={piece} scene={scene} />
    case 'anvil':
      return <Anvil piece={piece} scene={scene} />
    case 'counter':
      return <Counter piece={piece} scene={scene} />
  }
}

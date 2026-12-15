import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { gridToWorld, samePos, worldToGrid } from '../lib/grid'
import { anchorRef } from '../lib/labels'
import { WALK_SPEED, canControl, checkMove } from '../lib/rules'
import { useGame } from '../store/useGame'
import type { GridPos, Scene, Token } from '../types'
import { Character, type Motion } from './Character'
import { STANDEE_HEIGHT, Standee } from './Standee'

const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

/**
 * Token = personagem animado sobre um anel colorido.
 * Arrastar mostra a PRÉVIA DO CAMINHO; soltar faz o boneco andar casa por casa.
 */
export function TokenView({ token, scene }: { token: Token; scene: Scene }) {
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const { camera, gl, controls } = useThree()
  const viewer = useGame((s) => s.viewer)
  const moveToken = useGame((s) => s.moveToken)
  const tokens = useGame((s) => s.tokens)
  const walk = useGame((s) => s.walks[token.id])
  const arrivedAt = useGame((s) => s.arrivals[token.id])
  const mine = canControl(viewer, token)

  const motion = useRef<Motion>({ moving: false, celebrate: 0 })
  const queue = useRef<THREE.Vector3[]>([])
  const [hover, setHover] = useState(false)
  const [drag, setDrag] = useState<GridPos | null>(null)

  // Nasce no lugar certo; se acabou de passar por um portal, comemora.
  const placed = useRef(false)
  useLayoutEffect(() => {
    if (placed.current || !group.current) return
    group.current.position.set(...gridToWorld(token.pos, scene))
    if (arrivedAt && performance.now() - arrivedAt < 2500) motion.current.celebrate++
    placed.current = true
  }, [token.pos, scene, arrivedAt])

  // Casa nova → enfileira os pontos do caminho para o boneco seguir.
  const lastPos = useRef(token.pos)
  useLayoutEffect(() => {
    if (samePos(lastPos.current, token.pos)) return
    lastPos.current = token.pos
    const pts = walk && walk.length > 1 && samePos(walk[walk.length - 1], token.pos) ? walk.slice(1) : [token.pos]
    queue.current = pts.map((p) => new THREE.Vector3(...gridToWorld(p, scene)))
  }, [token.pos, walk, scene])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const next = queue.current[0]
    if (next) {
      const to = next.clone().sub(g.position)
      to.y = 0
      const dist = to.length()
      const step = WALK_SPEED * dt
      if (dist <= step) {
        g.position.copy(next)
        queue.current.shift()
      } else {
        g.position.addScaledVector(to.normalize(), step)
      }
      // vira para onde está andando (pelo caminho mais curto do ângulo). Standee não: ele encara a câmera.
      if (dist > 0.001 && body.current && !token.image) {
        const want = Math.atan2(to.x, to.z)
        let diff = want - body.current.rotation.y
        diff = Math.atan2(Math.sin(diff), Math.cos(diff))
        body.current.rotation.y += diff * Math.min(1, dt * 14)
      }
    }
    motion.current.moving = queue.current.length > 0
  })

  // Ponteiro da tela → ponto no chão (raio x plano y = 0).
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const toGround = (ev: PointerEvent) => {
    const r = gl.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hit = new THREE.Vector3()
    return raycaster.ray.intersectPlane(GROUND, hit) ? hit : null
  }

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return
    if (useGame.getState().tool !== 'move') return // régua/ping: o clique vai pro chão
    e.stopPropagation()
    const startX = e.nativeEvent.clientX
    const startY = e.nativeEvent.clientY
    // token de outra pessoa: só abre o menu (de leitura)
    if (!mine || queue.current.length) {
      const up = (ev: PointerEvent) => {
        window.removeEventListener('pointerup', up)
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) useGame.getState().openMenu(token.id)
      }
      window.addEventListener('pointerup', up)
      return
    }
    const ctrl = controls as unknown as { enabled: boolean } | null
    if (ctrl) ctrl.enabled = false // não deixa o mapa "panear" junto
    document.body.style.cursor = 'grabbing'
    setDrag(token.pos)

    let last: GridPos = token.pos
    let moved = 0
    const move = (ev: PointerEvent) => {
      moved = Math.max(moved, Math.hypot(ev.clientX - startX, ev.clientY - startY))
      const p = toGround(ev)
      if (!p) return
      const cell = worldToGrid(p.x, p.z, scene)
      if (!samePos(cell, last)) {
        last = cell
        setDrag(cell)
      }
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (ctrl) ctrl.enabled = true
      document.body.style.cursor = ''
      setDrag(null)
      if (!samePos(last, token.pos)) moveToken(token.id, last)
      else if (moved < 6) useGame.getState().openMenu(token.id) // foi um clique, não um arrasto
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // Prévia: caminho pontilhado + marcador no destino
  const preview = useMemo(() => {
    if (!drag || samePos(drag, token.pos)) return null
    const c = checkMove(tokens, scene, token.id, drag)
    const color = !c.ok ? '#e5484d' : c.portal ? '#ffd166' : '#5fe08f'
    const dots = c.ok ? c.path.slice(1, -1).map((p) => gridToWorld(p, scene)) : []
    return { target: gridToWorld(drag, scene), color, dots }
  }, [drag, tokens, scene, token.id, token.pos])

  const menuOpen = useGame((s) => s.menuTokenId === token.id)
  const active = hover || !!drag || menuOpen

  return (
    <>
      <group
        ref={group}
        onPointerDown={onPointerDown}
        onPointerOver={() => {
          setHover(true)
          if (mine && !drag) document.body.style.cursor = 'grab'
        }}
        onPointerOut={() => {
          setHover(false)
          if (!drag) document.body.style.cursor = ''
        }}
      >
        {/* anel colorido no chão (identifica o jogador) */}
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={!token.image || active}>
          <ringGeometry args={[0.36, active ? 0.47 : 0.44, 40]} />
          <meshBasicMaterial color={token.color} transparent opacity={active ? 1 : 0.85} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.36, 40]} />
          <meshBasicMaterial color={token.color} transparent opacity={0.16} depthWrite={false} />
        </mesh>
        {token.image ? (
          <Standee src={token.image} color={token.color} motion={motion} />
        ) : (
          <group ref={body} rotation={[0, Math.PI / 6, 0]}>
            <Character id={token.model} motion={motion} />
          </group>
        )}
        {/* área de clique invisível (mais fácil de pegar que a malha animada) */}
        <mesh position={[0, token.image ? STANDEE_HEIGHT / 2 : 0.5, 0]}>
          <cylinderGeometry args={[0.4, 0.4, token.image ? STANDEE_HEIGHT : 1.1, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <group position={[0, token.image ? STANDEE_HEIGHT + 0.2 : 1.25, 0]} ref={anchorRef(`token:${token.id}`)} />
      </group>

      {preview && (
        <group>
          {preview.dots.map((d, i) => (
            <mesh key={i} position={[d[0], 0.03, d[2]]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.08, 16]} />
              <meshBasicMaterial color={preview.color} toneMapped={false} />
            </mesh>
          ))}
          <mesh position={[preview.target[0], 0.03, preview.target[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.3, 0.44, 40]} />
            <meshBasicMaterial color={preview.color} toneMapped={false} />
          </mesh>
          <mesh position={[preview.target[0], 0.025, preview.target[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.94, 0.94]} />
            <meshBasicMaterial color={preview.color} transparent opacity={0.25} depthWrite={false} />
          </mesh>
        </group>
      )}
    </>
  )
}

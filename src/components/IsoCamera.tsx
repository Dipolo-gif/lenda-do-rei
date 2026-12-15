import { MapControls, OrthographicCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { MapControls as MapControlsImpl } from 'three-stdlib'
import { gridToWorld } from '../lib/grid'
import { useGame } from '../store/useGame'
import type { Scene } from '../types'

// Ângulo isométrico "de verdade": a câmera olha de cima a ~35,26°.
const ELEVATION = Math.atan(1 / Math.SQRT2)
const DISTANCE = 40

/** Estado compartilhado da câmera (lido pelas paredes para o recorte). */
export const camState = { azimuth: Math.PI / 4 }

/** Quantas casas cabem na tela ao entrar numa cena (mapas grandes começam "de perto"). */
const START_VIEW = 22

export function IsoCamera({ scene, focus, resetKey }: { scene: Scene; focus: [number, number]; resetKey: string }) {
  const rot = useGame((s) => s.rot)
  const focusReq = useGame((s) => s.focus)
  const controls = useRef<MapControlsImpl>(null)
  const { size, camera } = useThree()

  const whole = (Math.max(scene.width, scene.depth) + scene.margin * 1.5) * 1.12
  const minZoom = Math.min(size.width, size.height) / (whole * 1.25)

  // Ao trocar de cena: mira no próprio token (ou no centro, para o Mestre).
  // Mapa pequeno cabe inteiro; mapa grande começa mostrando ~22 casas.
  // (aplicado no próximo frame: na primeira montagem os controles ainda não existem)
  const pending = useRef(true)
  useEffect(() => {
    pending.current = true
  }, [resetKey])
  const applyReset = () => {
    const c = controls.current
    if (!c) return
    pending.current = false
    const startView = size.width < 700 ? 13 : START_VIEW // celular começa mais perto
    const big = whole > startView * 1.3
    c.target.set(big ? focus[0] : 0, 0, big ? focus[1] : 0)
    ;(camera as THREE_Ortho).zoom = Math.min(size.width, size.height) / Math.min(whole, startView * 1.12)
    camera.updateProjectionMatrix()
  }

  // Pedido de "ir até o token" (barra do grupo / menu do token): desliza até lá
  const focusGoal = useRef<THREE.Vector3 | null>(null)
  useEffect(() => {
    if (!focusReq || focusReq.sceneId !== scene.id) return
    const [x, , z] = gridToWorld(focusReq.pos, scene)
    focusGoal.current = new THREE.Vector3(x, 0, z)
    // garante um zoom confortável para ver o personagem
    const cam = camera as THREE_Ortho
    const comfy = Math.min(size.width, size.height) / (START_VIEW * 0.8)
    if (cam.zoom < comfy) {
      cam.zoom = comfy
      cam.updateProjectionMatrix()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusReq?.n, scene.id])

  // Anima a rotação de 90° em 90° e mantém a câmera "presa" ao alvo.
  useFrame((_, dt) => {
    if (pending.current) applyReset()
    const c = controls.current
    if (!c) return
    if (focusGoal.current) {
      c.target.lerp(focusGoal.current, Math.min(1, dt * 7))
      if (c.target.distanceTo(focusGoal.current) < 0.02) focusGoal.current = null
    }
    // não deixa arrastar o mapa para fora do tabuleiro
    const lx = scene.width / 2 + scene.margin / 2
    const lz = scene.depth / 2 + scene.margin / 2
    c.target.x = THREE.MathUtils.clamp(c.target.x, -lx, lx)
    c.target.z = THREE.MathUtils.clamp(c.target.z, -lz, lz)
    const goal = Math.PI / 4 + rot * (Math.PI / 2)
    camState.azimuth += (goal - camState.azimuth) * Math.min(1, dt * 10)
    const r = DISTANCE * Math.cos(ELEVATION)
    camera.position.set(
      c.target.x + Math.cos(camState.azimuth) * r,
      c.target.y + DISTANCE * Math.sin(ELEVATION),
      c.target.z + Math.sin(camState.azimuth) * r,
    )
    camera.lookAt(c.target)
  })

  return (
    <>
      <OrthographicCamera makeDefault near={0.1} far={200} position={[20, 20, 20]} zoom={40} />
      <MapControls
        ref={controls}
        makeDefault
        enableRotate={false}
        minZoom={minZoom}
        maxZoom={160}
        enableDamping={false}
      />
    </>
  )
}

type THREE_Ortho = THREE.OrthographicCamera

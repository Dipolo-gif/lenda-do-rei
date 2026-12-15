import { Sparkles } from '@react-three/drei'
import { EffectComposer, N8AO, Vignette } from '@react-three/postprocessing'
import { Suspense } from 'react'
import { SCENES } from '../data/scenes'
import { gridToWorld } from '../lib/grid'
import { preloadAllModels } from '../lib/models'
import { useGame, useViewSceneId } from '../store/useGame'
import type { Scene } from '../types'
import { Bridge } from './Bridge'
import { Diorama } from './Diorama'
import { IsoCamera } from './IsoCamera'

// Baixa TODOS os modelos logo no início (≈5 MB): trocar de cena fica instantâneo.
preloadAllModels()

/** Clima de cada situação: cor do fundo, luz ambiente, sol/lua. */
function mood(scene: Scene, night: boolean) {
  if (scene.indoor)
    return { bg: '#120d0b', sky: '#ffd6a6', ground: '#2a1b12', amb: 0.7, sun: '#ffd09a', sunI: 0.75, sunPos: [-4, 9, -3] as const }
  if (night)
    return { bg: '#0b1020', sky: '#5d74b8', ground: '#141019', amb: 0.55, sun: '#a8bcff', sunI: 0.7, sunPos: [-9, 14, -5] as const }
  return { bg: '#a9cfe0', sky: '#e6f3ff', ground: '#6b5236', amb: 1.15, sun: '#fff0d4', sunI: 2.6, sunPos: [9, 15, 6] as const }
}

/** Tudo que vai dentro do <Canvas>: câmera, luz, diorama e efeitos. */
export function World() {
  const sceneId = useViewSceneId()
  const scene = SCENES[sceneId]
  const night = useGame((s) => s.night)
  const viewerKey = useGame((s) => (s.viewer.kind === 'gm' ? 'gm' : s.viewer.playerId))
  // onde a câmera mira ao entrar: no próprio token (jogador) ou no centro (Mestre)
  const focus = useGame((s) => {
    if (s.viewer.kind !== 'player') return '0,0'
    const pid = s.viewer.playerId
    const t = Object.values(s.tokens).find((t) => t.ownerId === pid)
    if (!t) return '0,0'
    const [x, , z] = gridToWorld(t.pos, SCENES[t.sceneId])
    return `${x},${z}`
  })
  const hiQuality = useGame((s) => s.hiQuality)
  const m = mood(scene, night)
  const span = Math.max(scene.width, scene.depth) / 2 + scene.margin + 2
  const big = scene.width * scene.depth > 600
  const sparkCount = (n: number) => Math.round(n * Math.max(1, (scene.width * scene.depth) / 200))

  return (
    <>
      <color attach="background" args={[m.bg]} />
      <IsoCamera scene={scene} focus={focus.split(',').map(Number) as [number, number]} resetKey={`${scene.id}|${viewerKey}`} />
      <hemisphereLight args={[m.sky, m.ground, m.amb]} />
      <directionalLight
        position={m.sunPos as unknown as [number, number, number]}
        intensity={m.sunI}
        color={m.sun}
        castShadow
        shadow-mapSize={big ? [4096, 4096] : [2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      <Suspense fallback={null}>
        <Diorama key={scene.id} scene={scene} />
      </Suspense>

      {/* partículas: poeira dourada nos interiores, vaga-lumes à noite, pólen de dia */}
      {scene.indoor ? (
        <Sparkles count={40} scale={[scene.width, 2, scene.depth]} position={[0, 1, 0]} size={2.2} speed={0.25} opacity={0.5} color="#ffcf8a" />
      ) : night ? (
        <Sparkles count={sparkCount(60)} scale={[scene.width + 2, 1.6, scene.depth + 2]} position={[0, 0.9, 0]} size={3.2} speed={0.4} color="#d8ff7a" />
      ) : (
        <Sparkles count={sparkCount(30)} scale={[scene.width, 2.5, scene.depth]} position={[0, 1.4, 0]} size={1.6} speed={0.2} opacity={0.6} color="#fffbe6" />
      )}

      {hiQuality && (
        <EffectComposer multisampling={4} enableNormalPass={false}>
          <N8AO aoRadius={0.55} distanceFalloff={0.6} intensity={2.2} halfRes />
          <Vignette offset={0.25} darkness={scene.indoor ? 0.75 : 0.45} />
        </EffectComposer>
      )}
      <Bridge />
    </>
  )
}

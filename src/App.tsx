import { Canvas } from '@react-three/fiber'
import { lazy, Suspense } from 'react'
import { Map2D } from './maps2d/Map2D'
import { useGame } from './store/useGame'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { Hud } from './ui/Hud'
import { LabelsLayer } from './ui/LabelsLayer'

const World = lazy(() => import('./components/World').then(({ World }) => ({ default: World })))

export default function App() {
  const map2D = useGame((s) => s.map2D)
  return (
    <div className="relative h-full w-full select-none">
      {map2D ? <Map2D /> : (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }} onContextMenu={(e) => e.preventDefault()}>
              <World />
            </Canvas>
          </Suspense>
        </ErrorBoundary>
      )}
      <LabelsLayer />
      <div className="pointer-events-none absolute inset-0">
        <Hud />
      </div>
    </div>
  )
}

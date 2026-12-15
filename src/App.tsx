import { Canvas } from '@react-three/fiber'
import { World } from './components/World'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { Hud } from './ui/Hud'
import { LabelsLayer } from './ui/LabelsLayer'

export default function App() {
  return (
    <div className="relative h-full w-full select-none">
      <ErrorBoundary>
      <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }} onContextMenu={(e) => e.preventDefault()}>
        <World />
      </Canvas>
      </ErrorBoundary>
      <LabelsLayer />
      <div className="pointer-events-none absolute inset-0">
        <Hud />
      </div>
    </div>
  )
}

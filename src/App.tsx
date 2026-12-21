import { Map2D } from './maps2d/Map2D'
import { Hud } from './ui/Hud'
import { LabelsLayer } from './ui/LabelsLayer'

export default function App() {
  return (
    <div className="relative h-full w-full select-none">
      <Map2D />
      <LabelsLayer />
      <div className="pointer-events-none absolute inset-0">
        <Hud />
      </div>
    </div>
  )
}

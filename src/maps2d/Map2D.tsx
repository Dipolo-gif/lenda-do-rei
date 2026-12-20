import { useEffect, useRef } from 'react'
import { useGame, useViewSceneId } from '../store/useGame'
import { mountBoard } from './controller'
import atlas from './valdoria.webp'

export function Map2D() {
  const ref = useRef<HTMLCanvasElement>(null)
  const id = useViewSceneId()
  const scene = useGame(s => s.scenes[id])
  const viewer = useGame(s => s.viewer)
  const started = useGame(s => s.started)
  useEffect(() => {
    const canvas = ref.current!
    const image = new Image()
    let dispose: (() => void) | undefined
    image.onload = () => { dispose = mountBoard(canvas, scene, image) }
    image.onerror = () => useGame.setState({ map2D: false })
    image.src = atlas
    return () => {
      image.onload = image.onerror = null
      dispose?.()
    }
  }, [scene, viewer, started])
  return <canvas ref={ref} aria-label={'Mapa 2D — ' + scene.name}
    className="block h-full w-full touch-none" style={{ background: '#191322' }} />
}


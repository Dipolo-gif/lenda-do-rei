import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useGame, visibleTo } from '../store/useGame'
import type { Piece, Scene } from '../types'
import { Floor } from './Floor'
import { GroundInput, PingsView, RulerView } from './GroundTools'
import { LampSystem } from './LampSystem'
import { ModelBatches } from './ModelBatch'
import { PieceView } from './Pieces'
import { PortalMarker } from './PortalMarker'
import { TokenView } from './TokenView'

/**
 * Um diorama = uma cena. Só é montado para a cena que ESTE cliente está vendo
 * (o próprio token, ou a que o Mestre abriu): interiores vazios nunca são desenhados.
 * O App monta isto com `key={scene.id}`: trocar de cena desmonta tudo.
 */
export function Diorama({ scene }: { scene: Scene }) {
  // Só os tokens DESTA cena. Os outros nem chegam a existir aqui.
  // (e o jogador não recebe tokens que o Mestre escondeu)
  const tokens = useGame(
    useShallow((s) => Object.values(s.tokens).filter((t) => t.sceneId === scene.id && visibleTo(s.viewer, t))),
  )

  // Modelos estáticos vão em lote (instancing); o resto (paredes que recortam,
  // tochas, velas com luz…) é desenhado peça por peça.
  const { batched, single, lamps } = useMemo(() => {
    const batched: Extract<Piece, { kind: 'model' }>[] = []
    const single: Piece[] = []
    const lamps: Extract<Piece, { kind: 'lamp' }>[] = []
    for (const p of scene.pieces) {
      if (p.kind === 'model' && p.model !== 'candle') batched.push(p)
      else if (p.kind === 'lamp') lamps.push(p)
      else single.push(p)
    }
    return { batched, single, lamps }
  }, [scene])

  return (
    <group>
      <Floor scene={scene} />
      <GroundInput scene={scene} />
      <RulerView scene={scene} />
      <PingsView scene={scene} />
      <ModelBatches pieces={batched} scene={scene} />
      {single.map((p, i) => (
        <PieceView key={i} piece={p} scene={scene} />
      ))}
      {lamps.length > 0 && <LampSystem lamps={lamps} scene={scene} />}
      {scene.portals.map((p) => (
        <PortalMarker key={p.id} portal={p} scene={scene} />
      ))}
      {tokens.map((t) => (
        <TokenView key={t.id} token={t} scene={scene} />
      ))}
    </group>
  )
}

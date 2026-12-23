import { useEffect, useRef } from 'react'

/**
 * Mostra a animação gerada: andando nas 4 direções e, se a folha tiver, sentado e lutando.
 * (Folha: 4 linhas × 5 quadros = passo, parado, passo, sentado, luta; ou só os 3 de andar.)
 */
export function SheetPreview({ sheet, cols }: { sheet: string; cols: 3 | 5 }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const img = new Image()
    img.src = sheet
    let raf = 0
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (!img.naturalWidth) return
      const FW = img.naturalWidth / cols
      const FH = img.naturalHeight / 4
      const slots = cols === 5 ? 6 : 4
      const h = cv.height
      const w = (FW * h) / FH
      const gap = (cv.width - w * slots) / (slots - 1)
      ctx.clearRect(0, 0, cv.width, cv.height)
      const step = [0, 1, 2, 1][Math.floor(t / 170) % 4]
      for (let r = 0; r < 4; r++) ctx.drawImage(img, step * FW, r * FH, FW, FH, r * (w + gap), 0, w, h)
      if (cols === 5) {
        ctx.drawImage(img, 3 * FW, 0, FW, FH, 4 * (w + gap), 0, w, h)
        ctx.drawImage(img, 4 * FW, 0, FW, FH, 5 * (w + gap), 0, w, h)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [sheet, cols])
  return (
    <div className="rounded-xl bg-black/30 p-2 ring-1 ring-white/10">
      <canvas ref={ref} width={460} height={92} className="h-auto w-full" />
      <div className="mt-1 grid text-center text-[10px] text-white/45" style={{ gridTemplateColumns: `repeat(${cols === 5 ? 6 : 4}, 1fr)` }}>
        <span>frente</span>
        <span>esquerda</span>
        <span>direita</span>
        <span>costas</span>
        {cols === 5 && (
          <>
            <span>sentado</span>
            <span>luta</span>
          </>
        )}
      </div>
    </div>
  )
}

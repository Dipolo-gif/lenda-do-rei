/**
 * Reduz a imagem e devolve como data URL WebP — fica leve pra mandar pela rede.
 * Padrão: máx. 768 px de altura (personagens e objetos). Com `side`, limita o lado
 * maior (imagens para mostrar aos jogadores: cartas, mapas, pistas).
 */
export async function shrinkImage(file: File | Blob, opts: { height?: number; side?: number; quality?: number } = {}): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const { naturalWidth: w, naturalHeight: h } = img
    const k = opts.side ? Math.min(1, opts.side / Math.max(w, h)) : Math.min(1, (opts.height ?? 768) / h)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w * k))
    c.height = Math.max(1, Math.round(h * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/webp', opts.quality ?? 0.9)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** "guarda_bancario-02.png" → "Guarda bancario 02" */
export function nameFromFile(name: string) {
  const base = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  return (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 40) || 'Sem nome'
}

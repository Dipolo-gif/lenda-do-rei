import { CHARACTER_PRESETS } from '../data/characters'

export function CharacterPicker({ image, onSelect }: { image?: string; onSelect: (image: string) => void }) {
  return (
    <fieldset className="mt-3">
      <legend className="mb-2 text-xs font-semibold text-gold-soft">Personagens da mesa</legend>
      <div className="grid grid-cols-4 gap-1.5">
        {CHARACTER_PRESETS.map(p => (
          <button key={p.id} type="button" aria-label={p.name} title={p.name}
            aria-pressed={image === p.image} onClick={() => onSelect(p.image)}
            className="flex h-24 items-center justify-center rounded-lg bg-black/25 p-1 transition hover:bg-white/10"
            style={{ boxShadow: image === p.image ? 'inset 0 0 0 2px #d9b45a' : undefined }}>
            <img src={p.image} alt={p.name} className="h-full max-w-full object-contain" style={{ imageRendering: 'pixelated' }} />
          </button>
        ))}
      </div>
    </fieldset>
  )
}

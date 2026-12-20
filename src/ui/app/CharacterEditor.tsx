import { CharacterPicker } from '../CharacterPicker'
import { ImageUp, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { shrinkImage } from '../../lib/images'
import { COLORS, type Character, authError, useAccount } from '../../store/useAccount'

type Draft = Omit<Character, 'id'> & { id?: string }

const EMPTY: Draft = { name: '', klass: '', level: 1, hpMax: 10, ac: 12, color: COLORS[0], notes: '' }

/** Criar / editar personagem: imagem do standee, nome, classe, nível, vida, CA, cor e anotações. */
export function CharacterEditor({ initial, onClose, onSaved }: { initial?: Character; onClose: () => void; onSaved?: (id: string) => void }) {
  const save = useAccount((s) => s.saveCharacter)
  const remove = useAccount((s) => s.deleteCharacter)
  const [d, setD] = useState<Draft>(initial ?? { ...EMPTY, color: COLORS[Math.floor(Math.random() * COLORS.length)] })
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const ok = d.name.trim().length > 0

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <form
        className="panel anim-rise flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-b-none sm:rounded-b-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault()
          if (!ok || busy) return
          setBusy(true)
          try {
            const id = await save({ ...d, name: d.name.trim(), klass: d.klass.trim() })
            onSaved?.(id)
            onClose()
          } catch (err) {
            setBusy(false)
            window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(err) }))
          }
        }}
      >
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-3">
          <span className="title text-lg font-bold text-gold-soft">{initial ? 'Editar personagem' : 'Novo personagem'}</span>
          <button type="button" className="icon-btn h-9 w-9" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="scroll-thin grid gap-5 overflow-y-auto p-5 sm:grid-cols-[200px_minmax(0,1fr)]">
          {/* imagem do standee */}
          <div>
            <button
              type="button"
              onClick={() => file.current?.click()}
              className="relative mx-auto flex aspect-[3/4] w-full max-w-[200px] flex-col items-center justify-center gap-2 overflow-hidden rounded-xl bg-black/30 text-white/45 ring-1 ring-white/10 transition hover:ring-gold/50"
              style={{ background: d.image ? `radial-gradient(circle at 50% 85%, ${d.color}55, transparent 60%), #15121b` : undefined }}
            >
              {d.image ? (
                <img src={d.image} alt="" className="h-full w-full object-contain p-2" />
              ) : (
                <>
                  <ImageUp size={30} />
                  <span className="px-3 text-center text-xs">{busy ? 'Carregando…' : 'Enviar imagem do personagem'}</span>
                </>
              )}
            </button>
            <p className="mt-2 text-[11px] leading-snug text-white/40">Corpo inteiro, fundo transparente (PNG ou WebP). Vira o standee no mapa.</p>
            <CharacterPicker image={d.image} onSelect={image => set('image', image)} />
            {d.image && (
              <button type="button" className="btn mt-2 h-9 min-h-9 w-full text-xs" onClick={() => set('image', undefined)}>
                Tirar imagem
              </button>
            )}
            <input
              ref={file}
              type="file"
              accept="image/png,image/webp,image/jpeg,image/gif"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setBusy(true)
                set('image', await shrinkImage(f))
                setBusy(false)
              }}
            />
          </div>

          {/* dados */}
          <div className="grid content-start gap-3">
            <Field label="Nome">
              <input value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Julie" className="inp" autoFocus />
            </Field>
            <Field label="Classe">
              <input value={d.klass} onChange={(e) => set('klass', e.target.value)} placeholder="Ex.: Ladina, Dobrador de Água…" className="inp" />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Nível">
                <input type="number" min={1} max={20} inputMode="numeric" value={d.level} onChange={(e) => set('level', Number(e.target.value) || 1)} className="inp text-center" />
              </Field>
              <Field label="Vida máx.">
                <input type="number" min={1} inputMode="numeric" value={d.hpMax} onChange={(e) => set('hpMax', Number(e.target.value) || 1)} className="inp text-center" />
              </Field>
              <Field label="CA">
                <input type="number" min={1} inputMode="numeric" value={d.ac} onChange={(e) => set('ac', Number(e.target.value) || 10)} className="inp text-center" />
              </Field>
            </div>
            <Field label="Cor no tabuleiro">
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set('color', c)}
                    aria-label={`Cor ${c}`}
                    className="h-9 w-9 rounded-full transition"
                    style={{ background: c, boxShadow: d.color === c ? `0 0 0 2px #15121b, 0 0 0 4px ${c}` : undefined }}
                  />
                ))}
              </div>
            </Field>
            <Field label="Anotações">
              <textarea
                value={d.notes}
                onChange={(e) => set('notes', e.target.value)}
                rows={3}
                placeholder="História, aparência, objetivos…"
                className="inp h-auto resize-none py-2"
              />
            </Field>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-white/8 px-5 py-3">
          {initial && (
            <button
              type="button"
              className="btn text-[#ff9b8f]"
              onClick={() => {
                if (confirmDelete(initial.name)) {
                  void remove(initial.id)
                  onClose()
                }
              }}
            >
              <Trash2 size={16} /> Excluir
            </button>
          )}
          <div className="flex-1" />
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={!ok || busy} className="btn btn-gold disabled:opacity-40">
            Salvar
          </button>
        </div>
      </form>
    </div>
  )
}

// a página roda num quadro que bloqueia confirm(): confirmação feita com 2 cliques
let armed = ''
function confirmDelete(name: string) {
  if (armed === name) {
    armed = ''
    return true
  }
  armed = name
  setTimeout(() => (armed = ''), 2500)
  window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: `Clique de novo em Excluir para apagar ${name}.` }))
  return false
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-white/60">{label}</span>
      {children}
    </label>
  )
}

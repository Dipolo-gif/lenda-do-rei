import { Box, Film, Image as ImageIcon, ImageUp, Trash2, UserRound, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { nameFromFile, shrinkImage } from '../../lib/images'
import { makeSheet } from '../../lib/spritesheet'
import { SheetPreview } from '../SheetPreview'
import { COLORS, type AssetKind, type Character, authError, kindOf, useAccount } from '../../store/useAccount'

type Draft = Omit<Character, 'id'> & { id?: string }

const EMPTY: Draft = { name: '', klass: '', level: 1, hpMax: 10, ac: 12, color: COLORS[0], notes: '' }

export const KIND_LABEL: Record<AssetKind, string> = { character: 'Personagem', prop: 'Objeto', image: 'Imagem' }
export const KIND_ICON = { character: UserRound, prop: Box, image: ImageIcon }
export const SIZES: { v: number; label: string }[] = [
  { v: 0.6, label: 'P' },
  { v: 1, label: 'M' },
  { v: 1.5, label: 'G' },
  { v: 2, label: 'GG' },
]

/**
 * Criar / editar um item do acervo (o lápis do card).
 * Personagem: imagem do standee, nome, classe, nível, vida, CA, cor e anotações.
 * Objeto: imagem, nome e tamanho no mapa. Imagem (para mostrar): imagem e nome.
 */
export function CharacterEditor({
  initial,
  template,
  kind = 'character',
  folder,
  onClose,
  onSaved,
}: {
  initial?: Character
  /** começa preenchido (ex.: cópia de um personagem da mesa), mas salva como novo */
  template?: Omit<Character, 'id'>
  kind?: AssetKind
  folder?: string
  onClose: () => void
  onSaved?: (id: string) => void
}) {
  const save = useAccount((s) => s.saveCharacter)
  const remove = useAccount((s) => s.deleteCharacter)
  const all = useAccount((s) => s.characters)
  const [d, setD] = useState<Draft>(
    initial ?? (template ? { ...template, ...(folder ? { folder } : {}) } : null) ?? { ...EMPTY, kind, ...(folder ? { folder } : {}), ...(kind === 'prop' ? { size: 0.6 } : {}), color: COLORS[Math.floor(Math.random() * COLORS.length)] },
  )
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const sheetFile = useRef<HTMLInputElement>(null)
  const [sheetMsg, setSheetMsg] = useState<string | null>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const ok = d.name.trim().length > 0
  const k = kindOf(d) as AssetKind
  const folders = all.filter((c) => c.kind === 'folder' && (c.tab ?? 'character') === k)

  // vai direto no <body>: dentro de um painel com desfoque o "fixed" fica preso e corta a janela
  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <form
        className="panel anim-rise flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-b-none sm:rounded-b-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault()
          if (!ok || busy) return
          setBusy(true)
          try {
            const clean = { ...d, name: d.name.trim(), klass: d.klass.trim() }
            if (!clean.folder) delete clean.folder
            const id = await save(clean)
            onSaved?.(id)
            onClose()
          } catch (err) {
            setBusy(false)
            window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(err) }))
          }
        }}
      >
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-3">
          <span className="title text-lg font-bold text-gold-soft">
            {initial ? 'Editar' : 'Novo'} {KIND_LABEL[k].toLowerCase()}
          </span>
          <button type="button" className="icon-btn h-9 w-9" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="scroll-thin grid gap-5 overflow-y-auto p-5 sm:grid-cols-[200px_minmax(0,1fr)]">
          {/* imagem */}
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
                  <span className="px-3 text-center text-xs">{busy ? 'Carregando…' : 'Enviar imagem'}</span>
                </>
              )}
            </button>
            <p className="mt-2 text-[11px] leading-snug text-white/40">
              {k === 'image'
                ? 'Carta, mapa, pista, retrato… Você mostra para os jogadores na mesa.'
                : 'Corpo inteiro, fundo transparente (PNG ou WebP). Vira o standee no mapa.'}
            </p>
            {d.image && (
              <button type="button" className="btn mt-2 h-9 min-h-9 w-full text-xs" onClick={() => file.current?.click()}>
                <ImageUp size={14} /> Trocar imagem
              </button>
            )}
            {k !== 'image' && (
              <button type="button" className="btn mt-2 h-9 min-h-9 w-full text-xs" onClick={() => sheetFile.current?.click()} title="Folha com 4 linhas (frente, esquerda, direita, costas) e 5 colunas (passo, parado, passo, sentado, luta) — ou só 3 colunas de andar">
                <Film size={14} /> {d.sheet ? 'Trocar folha de sprites' : 'Folha de sprites (animação)'}
              </button>
            )}
            <input
              ref={sheetFile}
              type="file"
              accept="image/png,image/webp,image/jpeg,image/gif"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setBusy(true)
                setSheetMsg('Montando a animação…')
                const made = await makeSheet(f).catch(() => null)
                setBusy(false)
                if (!made) {
                  setSheetMsg('Não reconheci a folha. Use 4 linhas (frente, esquerda, direita, costas) e 5 colunas (passo, parado, passo, sentado, luta) — ou 3 colunas só de andar —, com espaço entre os bonecos e fundo transparente ou de uma cor só.')
                  return
                }
                setSheetMsg(null)
                setD((x) => ({ ...x, image: made.portrait, sheet: made.sheet, sheetCols: made.sheetCols, name: x.name || nameFromFile(f.name) }))
              }}
            />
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
                set('image', await shrinkImage(f, k === 'image' ? { side: 1280, quality: 0.82 } : {}))
                setBusy(false)
              }}
            />
          </div>

          {/* dados */}
          <div className="grid content-start gap-3">
            {(d.sheet || sheetMsg) && (
              <div>
                <span className="mb-1 flex items-center justify-between text-xs font-semibold text-white/60">
                  Animação
                  {d.sheet && (
                    <button type="button" className="text-[11px] font-normal text-white/45 underline" onClick={() => setD((x) => ({ ...x, sheet: undefined, sheetCols: undefined }))}>
                      tirar animação
                    </button>
                  )}
                </span>
                {d.sheet && <SheetPreview sheet={d.sheet} cols={d.sheetCols ?? 5} />}
                {sheetMsg && <p className={`mt-1 text-[11px] leading-snug ${busy ? 'text-white/50' : 'text-[#ffb3a8]'}`}>{sheetMsg}</p>}
              </div>
            )}
            <Field label="Nome">
              <input value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Guarda bancário" className="inp" autoFocus={!initial} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Tipo">
                <select value={k} onChange={(e) => setD((x) => ({ ...x, kind: e.target.value as AssetKind, folder: undefined }))} className="inp">
                  {(Object.keys(KIND_LABEL) as AssetKind[]).map((v) => (
                    <option key={v} value={v}>
                      {KIND_LABEL[v]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Pasta">
                <select value={d.folder ?? ''} onChange={(e) => set('folder', e.target.value || undefined)} className="inp">
                  <option value="">Sem pasta</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {k === 'character' && (
              <>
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
              </>
            )}

            {k !== 'image' && (
              <Field label="Tamanho no mapa">
                <div className="flex gap-1">
                  {SIZES.map((s) => (
                    <button
                      key={s.v}
                      type="button"
                      onClick={() => set('size', s.v)}
                      className={`btn h-10 min-h-10 flex-1 text-sm ${(d.size ?? (k === 'prop' ? 0.6 : 1)) === s.v ? 'ring-1 ring-gold text-gold-soft' : ''}`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </Field>
            )}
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
    </div>,
    document.body,
  )
}

// a página roda num quadro que bloqueia confirm(): confirmação feita com 2 cliques
let armed = ''
export function confirmDelete(name: string) {
  if (armed === name) {
    armed = ''
    return true
  }
  armed = name
  setTimeout(() => (armed = ''), 2500)
  window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: `Clique de novo em Excluir para apagar ${name}.` }))
  return false
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-white/60">{label}</span>
      {children}
    </label>
  )
}


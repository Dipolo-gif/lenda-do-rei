import type { DiceResult } from '../types'

// ─── Dados ───────────────────────────────────────────────────────────
// Entende fórmulas como "d20", "1d20+5", "2d6+1d4+3", "4d6-1".
// Vantagem/desvantagem: rola 2d20 e fica com o maior/menor.

const roll = (sides: number) => 1 + Math.floor(Math.random() * sides)

export function rollFormula(input: string, mode?: 'adv' | 'dis'): DiceResult | null {
  const formula = input.replace(/\s+/g, '').toLowerCase()
  if (!formula) return null
  const terms = formula.match(/[+-]?[^+-]+/g)
  if (!terms) return null

  const parts: DiceResult['parts'] = []
  let mod = 0
  let total = 0
  let crit: DiceResult['crit']

  for (const raw of terms) {
    const sign = raw.startsWith('-') ? -1 : 1
    const t = raw.replace(/^[+-]/, '')
    const dm = t.match(/^(\d*)d(\d+)$/)
    if (dm) {
      const count = Math.min(Number(dm[1] || 1), 100)
      const die = Number(dm[2])
      if (!die || die > 1000) return null
      // vantagem/desvantagem só vale para um d20 sozinho
      if (mode && die === 20 && count === 1) {
        const a = roll(20)
        const b = roll(20)
        const keep = mode === 'adv' ? Math.max(a, b) : Math.min(a, b)
        parts.push({ die, values: [a, b], kept: [keep] })
        total += sign * keep
        if (keep === 20) crit = 'hit'
        if (keep === 1) crit = 'miss'
      } else {
        const values = Array.from({ length: count }, () => roll(die))
        parts.push({ die, values, kept: values })
        total += sign * values.reduce((a, b) => a + b, 0)
        if (die === 20 && count === 1) {
          if (values[0] === 20) crit = 'hit'
          if (values[0] === 1) crit = 'miss'
        }
      }
    } else if (/^\d+$/.test(t)) {
      mod += sign * Number(t)
      total += sign * Number(t)
    } else return null
  }
  return { formula: input.trim(), parts, mod, total, crit, mode }
}

/** "12 + 5" — os dados que contaram, para mostrar no histórico. */
export function describe(r: DiceResult) {
  const dice = r.parts.map((p) => (p.values.length > 1 && p.kept.length === 1 ? `[${p.values.join(', ')}]→${p.kept[0]}` : p.kept.join(' + ')))
  const base = dice.join(' + ')
  return r.mod ? `${base} ${r.mod < 0 ? '−' : '+'} ${Math.abs(r.mod)}` : base
}

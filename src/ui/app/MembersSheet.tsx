import { Crown, Swords, X } from 'lucide-react'
import { useState } from 'react'
import { type Campaign, authError, useAccount } from '../../store/useAccount'

/**
 * Membros da campanha. Um Mestre pode tornar outro membro Mestre também
 * (ou voltar a ser jogador). Quem criou a campanha é sempre Mestre.
 */
export function MembersSheet({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const me = useAccount((s) => s.profile?.id)
  const setGm = useAccount((s) => s.setGameMaster)
  // a lista vem do banco em tempo real: pega a versão mais nova da campanha
  const live = useAccount((s) => s.campaigns.find((c) => c.id === campaign.id)) ?? campaign
  const [busy, setBusy] = useState<string | null>(null)
  const members = [...(live.members ?? [])].sort((a, b) => Number(b.gm) - Number(a.gm) || a.name.localeCompare(b.name))

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onClick={onClose}>
      <div className="panel anim-rise w-full max-w-md rounded-b-none p-5 sm:rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="title text-lg font-bold text-gold-soft">Membros da mesa</h2>
            <p className="mt-0.5 text-xs text-white/55">
              Para chamar alguém, mande o código <b className="font-mono text-gold-soft">{live.code}</b>. Depois que a pessoa entrar, você pode
              torná-la Mestre aqui.
            </p>
          </div>
          <button className="icon-btn shrink-0" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <ul className="scroll-thin mt-4 max-h-[55vh] space-y-2 overflow-y-auto">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full ${m.gm ? 'bg-[#b07cf0]/25 text-[#e0ccff]' : 'bg-white/10 text-white/70'}`}>
                {m.gm ? <Crown size={15} /> : <Swords size={15} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">
                  {m.name} {m.id === me && <span className="text-white/40">(você)</span>}
                </div>
                <div className="text-[11px] text-white/45">{m.owner ? 'Mestre · criou a campanha' : m.gm ? 'Mestre' : 'Jogador'}</div>
              </div>
              {!m.owner && m.id !== me && (
                <button
                  className={`btn h-9 px-3 text-xs ${m.gm ? '' : 'btn-gold'}`}
                  disabled={busy === m.id}
                  onClick={async () => {
                    setBusy(m.id)
                    try {
                      await setGm(live.id, m.id, !m.gm)
                    } catch (err) {
                      window.dispatchEvent(new CustomEvent('vtt-aviso', { detail: authError(err) }))
                    }
                    setBusy(null)
                  }}
                >
                  {busy === m.id ? '…' : m.gm ? 'Voltar a jogador' : 'Tornar Mestre'}
                </button>
              )}
            </li>
          ))}
          {members.length <= 1 && <li className="px-1 py-2 text-xs text-white/45">Ninguém entrou ainda. Mande o código da mesa para os jogadores.</li>}
        </ul>
      </div>
    </div>
  )
}

import { LogIn, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { ONLINE } from '../../online/firebase'
import { authError, useAccount } from '../../store/useAccount'

/**
 * Tela de entrada.
 * Online: e-mail + senha (Firebase), com abas "Entrar" e "Criar conta".
 * Local (sem internet): só nome e e-mail, salvo neste navegador.
 */
export function Login() {
  const login = useAccount((s) => s.login)
  const [mode, setMode] = useState<'entrar' | 'criar'>(ONLINE ? 'entrar' : 'criar')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const needName = !ONLINE || mode === 'criar'
  const ok =
    /\S+@\S+\.\S+/.test(email) && (!needName || name.trim().length >= 2) && (!ONLINE || password.length >= 6)

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="anim-rise w-full max-w-sm">
        <div className="text-center">
          <div className="title text-[12px] font-semibold tracking-[.35em] text-gold/80 uppercase">Mesa virtual 3D</div>
          <h1 className="title mt-1 text-5xl font-bold text-gold-soft drop-shadow-[0_2px_12px_rgb(217_180_90/.35)]">Valdória</h1>
          <p className="mt-2 text-sm text-white/60">Suas campanhas, seus personagens, um mundo que muda para cada jogador.</p>
        </div>

        <form
          className="panel mt-6 p-5"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!ok || busy) return
            setBusy(true)
            setErr(null)
            try {
              await login(name, email, password, mode === 'criar')
            } catch (error) {
              setErr(authError(error))
              setBusy(false)
            }
          }}
        >
          {ONLINE && (
            <div className="mb-4 grid grid-cols-2 rounded-xl bg-black/30 p-1" role="tablist">
              {(['entrar', 'criar'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => {
                    setMode(m)
                    setErr(null)
                  }}
                  className={`h-9 rounded-lg text-sm font-semibold transition ${mode === m ? 'bg-gold/20 text-gold-soft ring-1 ring-gold/40' : 'text-white/55'}`}
                >
                  {m === 'entrar' ? 'Entrar' : 'Criar conta'}
                </button>
              ))}
            </div>
          )}

          {needName && (
            <>
              <label className="block text-xs font-semibold text-white/60" htmlFor="nome">
                Seu nome
              </label>
              <input id="nome" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Como a mesa vai te chamar" className="inp mt-1" />
            </>
          )}
          <label className={`block text-xs font-semibold text-white/60 ${needName ? 'mt-3' : ''}`} htmlFor="email">
            E-mail
          </label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="voce@exemplo.com" className="inp mt-1" />
          {ONLINE && (
            <>
              <label className="mt-3 block text-xs font-semibold text-white/60" htmlFor="senha">
                Senha
              </label>
              <input
                id="senha"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                placeholder={mode === 'criar' ? 'Mínimo de 6 caracteres' : 'Sua senha'}
                className="inp mt-1"
              />
            </>
          )}

          {err && <p className="mt-3 rounded-lg bg-blood/15 px-3 py-2 text-xs text-[#ffb3a8]">{err}</p>}

          <button disabled={!ok || busy} className="btn btn-gold mt-4 h-11 w-full disabled:opacity-40">
            {mode === 'criar' && ONLINE ? <UserPlus size={17} /> : <LogIn size={17} />}
            {busy ? 'Aguarde…' : mode === 'criar' && ONLINE ? 'Criar conta' : 'Entrar'}
          </button>
          {!ONLINE && (
            <p className="mt-3 text-center text-[11px] leading-snug text-white/35">
              Modo local: a conta fica salva só neste navegador. Na versão online você entra com e-mail e senha.
            </p>
          )}
        </form>
      </div>
    </div>
  )
}

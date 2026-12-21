import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, browserSessionPersistence, inMemoryPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth'
import { initializeFirestore, memoryLocalCache } from 'firebase/firestore'
import { FIREBASE_CONFIG } from './config'

// Modo online só quando há configuração e o build não pediu modo local
// (a prévia no Claude roda sempre local: ela não deixa o site falar com outros servidores).
export const ONLINE = !!FIREBASE_CONFIG && import.meta.env.VITE_OFFLINE !== '1'

const app = ONLINE ? initializeApp(FIREBASE_CONFIG!) : null
/**
 * Aba separada (?aba na URL): o login fica só nesta aba (sessionStorage), então dá pra
 * ter outra conta aberta em outra aba ao mesmo tempo — ex.: Mestre numa, jogador noutra.
 */
export const SEPARATE_TAB = (() => {
  try {
    if (new URLSearchParams(location.search).has('aba')) sessionStorage.setItem('vtt-aba', '1')
    return sessionStorage.getItem('vtt-aba') === '1'
  } catch {
    return false
  }
})()
export const auth = app
  ? initializeAuth(app, {
      persistence: SEPARATE_TAB
        ? [browserSessionPersistence, inMemoryPersistence]
        : [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    })
  : null
/** Abre uma aba nova com login independente (outra conta). */
export function openSeparateTab() {
  const url = new URL(location.href)
  url.search = '?aba=' + Date.now().toString(36)
  url.hash = ''
  window.open(url.toString(), '_blank', 'noopener')
}
// e-mails do Firebase (como o de recuperar senha) em português
if (auth) auth.languageCode = 'pt-BR'
export const db = app
  ? initializeFirestore(app, {
      ignoreUndefinedProperties: true, // campos vazios simplesmente não vão pro banco
      localCache: memoryLocalCache(),
    })
  : null

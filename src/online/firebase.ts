import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { initializeFirestore, memoryLocalCache } from 'firebase/firestore'
import { FIREBASE_CONFIG } from './config'

// Modo online só quando há configuração e o build não pediu modo local
// (a prévia no Claude roda sempre local: ela não deixa o site falar com outros servidores).
export const ONLINE = !!FIREBASE_CONFIG && import.meta.env.VITE_OFFLINE !== '1'

const app = ONLINE ? initializeApp(FIREBASE_CONFIG!) : null
export const auth = app ? getAuth(app) : null
// e-mails do Firebase (como o de recuperar senha) em português
if (auth) auth.languageCode = 'pt-BR'
export const db = app
  ? initializeFirestore(app, {
      ignoreUndefinedProperties: true, // campos vazios simplesmente não vão pro banco
      localCache: memoryLocalCache(),
    })
  : null

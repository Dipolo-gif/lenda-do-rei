// ─── Configuração do Firebase ────────────────────────────────────────
// Cole aqui o bloco `firebaseConfig` do console do Firebase
// (Configurações do projeto → Seus apps → Web). Essas chaves são públicas:
// quem protege os dados são as Regras do Firestore (firestore.rules).
// Deixe `null` para rodar no modo local (sem internet).

export const FIREBASE_CONFIG: {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId: string
} | null = null

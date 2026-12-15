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
} | null = {
  apiKey: 'AIzaSyAOklv1WDpTa3cT8PBHH0WHdeS3VfCkdiI',
  authDomain: 'lenda-do-rei.firebaseapp.com',
  projectId: 'lenda-do-rei',
  storageBucket: 'lenda-do-rei.firebasestorage.app',
  messagingSenderId: '869569179540',
  appId: '1:869569179540:web:b1549459d71dcca1236981',
}

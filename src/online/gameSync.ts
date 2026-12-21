import {
  collection,
  deleteField,
  doc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore'
import { useGame } from '../store/useGame'
import type { ChatMessage, Combat, GridPos, Token } from '../types'
import { auth, db } from './firebase'
import { setSync } from './syncRef'

// ─── Mesa online (Firestore) ─────────────────────────────────────────
// campaigns/{id}               → dados da campanha + dia/noite
// campaigns/{id}/tokens/{tid}  → um documento por token (posição, cena, vida, imagem…)
// campaigns/{id}/events/{eid}  → chat, rolagens e pings
//
// Cada ação é aplicada na hora neste navegador e enviada ao banco; os outros
// recebem pelo onSnapshot e animam igual (o caminho do token vai junto).

type TokenDoc = Token & { walk?: GridPos[]; walkId?: string; arrivedAt?: number }

const rid = () => Math.random().toString(36).slice(2, 10)

/** Conecta numa campanha. Resolve quando os tokens já chegaram (para poder entrar na mesa). */
export function connectGame(campaignId: string): Promise<void> {
  const seenWalk = new Map<string, string>()
  const seenArrive = new Map<string, number>()
  const tokensCol = collection(db!, 'campaigns', campaignId, 'tokens')
  const eventsCol = collection(db!, 'campaigns', campaignId, 'events')
  const me = auth!.currentUser!.uid

  useGame.setState({ tokens: {}, walks: {}, arrivals: {}, messages: [], pings: [] })

  return new Promise((resolve, reject) => {
    let firstTokens = true
    let firstEvents = true

    const stopTokens = onSnapshot(
      tokensCol,
      (snap) => {
        const st = useGame.getState()
        const tokens = { ...st.tokens }
        const walks = { ...st.walks }
        const arrivals = { ...st.arrivals }
        for (const ch of snap.docChanges()) {
          const id = ch.doc.id
          if (ch.type === 'removed') {
            delete tokens[id]
            continue
          }
          const { walk, walkId, arrivedAt, ...tok } = ch.doc.data() as TokenDoc
          if (walkId && walkId !== seenWalk.get(id)) {
            seenWalk.set(id, walkId)
            if (!firstTokens) walks[id] = walk ?? []
          }
          if (arrivedAt && arrivedAt !== seenArrive.get(id)) {
            seenArrive.set(id, arrivedAt)
            if (!firstTokens && Date.now() - arrivedAt < 5000) arrivals[id] = performance.now()
            walks[id] = []
          }
          tokens[id] = { ...tok, id }
        }
        useGame.setState({ tokens, walks, arrivals })
        if (firstTokens) {
          firstTokens = false
          resolve()
        }
      },
      reject,
    )

    const stopEvents = onSnapshot(query(eventsCol, orderBy('at'), limitToLast(80)), (snap) => {
      const st = useGame.getState()
      const known = new Set(st.messages.map((m) => m.id))
      const add: ChatMessage[] = []
      for (const ch of snap.docChanges()) {
        if (ch.type !== 'added') continue
        const e = ch.doc.data() as Omit<ChatMessage, 'kind'> & { kind: ChatMessage['kind'] | 'ping'; by?: string; x?: number; z?: number; sceneId?: string }
        if (e.kind === 'ping') {
          // ping dos outros (o seu já apareceu na hora)
          if (!firstEvents && e.by !== me && Date.now() - e.time < 8000)
            useGame.getState().showPing(e.sceneId!, e.x!, e.z!, e.color)
          continue
        }
        if (known.has(ch.doc.id)) continue
        add.push({ ...(e as ChatMessage), id: ch.doc.id })
        // rolagem de outra pessoa: mostra o resultado grande também
        if (!firstEvents && e.kind === 'roll' && e.roll && e.by !== me)
          useGame.setState({ lastRoll: { id: ch.doc.id, who: e.who, color: e.color, roll: e.roll } })
      }
      if (add.length)
        useGame.setState((s) => ({ messages: [...s.messages, ...add].sort((a, b) => a.time - b.time).slice(-200) }))
      firstEvents = false
    })

    const stopCampaign = onSnapshot(doc(db!, 'campaigns', campaignId), (snap) => {
      const night = !!snap.data()?.night
      if (useGame.getState().night !== night) useGame.setState({ night })
      const combat = (snap.data()?.combat ?? null) as Combat | null
      if (JSON.stringify(useGame.getState().combat) !== JSON.stringify(combat)) useGame.setState({ combat })
    })

    setSync({
      token: (id, patch) => {
        const { walk, arrived, ...rest } = patch
        const data: Record<string, unknown> = {}
        // `undefined` explícito (ex.: tirar a imagem) apaga o campo no banco
        for (const [k, v] of Object.entries(rest)) data[k] = v === undefined ? deleteField() : v
        if (walk) {
          const walkId = rid()
          seenWalk.set(id, walkId)
          data.walk = walk
          data.walkId = walkId
        }
        if (arrived) {
          const t = Date.now()
          seenArrive.set(id, t)
          data.arrivedAt = t
          data.walk = []
        }
        // merge: cria o token se não existir e, se existir, muda só esses campos
        setDoc(doc(tokensCol, id), data, { merge: true }).catch((e) => console.warn('[online] falha ao salvar token', e))
      },
      remove: (id) => {
        deleteDoc(doc(tokensCol, id)).catch((e) => console.warn('[online] falha ao remover token', e))
      },
      campaign: (patch) => {
        updateDoc(doc(db!, 'campaigns', campaignId), patch).catch((e) => console.warn('[online]', e))
      },
      message: (m) => {
        setDoc(doc(eventsCol, m.id), { ...m, by: me, at: serverTimestamp() }).catch((e) => console.warn('[online]', e))
      },
      ping: (p) => {
        setDoc(doc(eventsCol, rid()), { ...p, kind: 'ping', by: me, time: Date.now(), at: serverTimestamp() }).catch(() => {})
      },
      stop: () => {
        stopTokens()
        stopEvents()
        stopCampaign()
      },
    })
  })
}

export function disconnectGame() {
  setSync(null)
}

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
  where,
  type QuerySnapshot,
} from 'firebase/firestore'
import { useGame } from '../store/useGame'
import type { Area, ChatMessage, Combat, DoorState, GridPos, Token } from '../types'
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
export function connectGame(campaignId: string, role: 'gm' | 'player' = 'player'): Promise<void> {
  const seenWalk = new Map<string, string>()
  const seenArrive = new Map<string, number>()
  const tokensCol = collection(db!, 'campaigns', campaignId, 'tokens')
  const eventsCol = collection(db!, 'campaigns', campaignId, 'events')
  const areasCol = collection(db!, 'campaigns', campaignId, 'areas')
  const whispersCol = collection(db!, 'campaigns', campaignId, 'whispers')
  const me = auth!.currentUser!.uid

  useGame.setState({ tokens: {}, walks: {}, arrivals: {}, messages: [], pings: [], areas: {}, combat: null, doors: {} })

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
        // o Mestre mostrou uma imagem para todos: abre grande
        if (!firstEvents && e.show && e.image && e.by !== me && Date.now() - e.time < 60000)
          useGame.setState({ handout: { id: ch.doc.id, image: e.image, title: e.text, from: e.who } })
      }
      if (add.length)
        useGame.setState((s) => ({ messages: [...s.messages, ...add].sort((a, b) => a.time - b.time).slice(-200) }))
      firstEvents = false
    })

    const stopAreas = onSnapshot(areasCol, (snap) => {
      const areas = { ...useGame.getState().areas }
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed') delete areas[ch.doc.id]
        else areas[ch.doc.id] = { ...(ch.doc.data() as Area), id: ch.doc.id }
      }
      useGame.setState({ areas })
    })

    // mensagens secretas: o Mestre lê todas; o jogador, só as que mandou ou recebeu (as regras do banco garantem)
    let firstWhispers = true
    const onWhispers = (snap: QuerySnapshot) => {
      const add: ChatMessage[] = []
      const known = new Set(useGame.getState().messages.map((m) => m.id))
      for (const ch of snap.docChanges()) {
        if (ch.type !== 'added' || known.has(ch.doc.id)) continue
        const m = { ...(ch.doc.data() as ChatMessage), id: ch.doc.id }
        add.push(m)
        if (!firstWhispers && m.from !== me)
          useGame.setState(m.show && m.image ? { handout: { id: m.id, image: m.image, title: m.text, from: m.who } } : { secretPopup: m })
      }
      if (add.length) useGame.setState((s) => ({ messages: [...s.messages, ...add].sort((a, b) => a.time - b.time).slice(-200) }))
      firstWhispers = false
    }
    const stopWhispers =
      role === 'gm'
        ? [onSnapshot(query(whispersCol, orderBy('at'), limitToLast(60)), onWhispers)]
        : [onSnapshot(query(whispersCol, where('to', '==', me)), onWhispers), onSnapshot(query(whispersCol, where('from', '==', me)), onWhispers)]

    const stopCampaign = onSnapshot(doc(db!, 'campaigns', campaignId), (snap) => {
      const night = !!snap.data()?.night
      if (useGame.getState().night !== night) useGame.setState({ night })
      const combat = (snap.data()?.combat ?? null) as Combat | null
      if (JSON.stringify(useGame.getState().combat) !== JSON.stringify(combat)) useGame.setState({ combat })
      const doors = (snap.data()?.doors ?? {}) as Record<string, DoorState>
      if (JSON.stringify(useGame.getState().doors) !== JSON.stringify(doors)) useGame.setState({ doors })
      const fog = snap.data()?.fog !== false
      if (useGame.getState().fog !== fog) useGame.setState({ fog })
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
      area: (a) => {
        setDoc(doc(areasCol, a.id), a).catch((e) => console.warn('[online] área', e))
      },
      removeArea: (id) => {
        deleteDoc(doc(areasCol, id)).catch((e) => console.warn('[online] área', e))
      },
      remove: (id) => {
        deleteDoc(doc(tokensCol, id)).catch((e) => console.warn('[online] falha ao remover token', e))
      },
      campaign: (patch) => {
        updateDoc(doc(db!, 'campaigns', campaignId), patch).catch((e) => console.warn('[online]', e))
      },
      whisper: (m) => {
        setDoc(doc(whispersCol, m.id), { ...m, from: me, at: serverTimestamp() }).catch((e) => console.warn('[online] mensagem secreta', e))
      },
      message: (m) => {
        setDoc(doc(eventsCol, m.id), { ...m, by: me, at: serverTimestamp() }).catch((e) => console.warn('[online]', e))
      },
      ping: (p) => {
        setDoc(doc(eventsCol, rid()), { ...p, kind: 'ping', by: me, time: Date.now(), at: serverTimestamp() }).catch(() => {})
      },
      stop: () => {
        stopTokens()
        stopAreas()
        stopWhispers.forEach((f) => f())
        stopEvents()
        stopCampaign()
      },
    })
  })
}

export function disconnectGame() {
  setSync(null)
}

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { INITIAL_TOKENS } from '../data/scenes'
import { ONLINE, auth, db } from '../online/firebase'

// ─── Conta do usuário: perfil, personagens e campanhas ───────────────
// Modo LOCAL: tudo no navegador (localStorage), para testar sem internet.
// Modo ONLINE: Firebase Auth (e-mail + senha) e Firestore. As telas são as mesmas.

export type Profile = { id: string; name: string; email: string; color: string }

export type Character = {
  id: string
  name: string
  klass: string
  level: number
  hpMax: number
  ac: number
  color: string
  image?: string // standee em data URL
  notes: string
  /** O que é no acervo: personagem (padrão), objeto, imagem para mostrar, ou pasta. */
  kind?: AssetKind | 'folder'
  /** Pasta onde está (id da pasta); sem pasta = na raiz da aba. */
  folder?: string
  /** Pasta: em qual aba ela fica. */
  tab?: AssetKind
  /** Tamanho padrão no mapa (objetos costumam ser menores). */
  size?: number
  /** Animação gerada da folha de sprites (andar, sentar, luta). */
  sheet?: string
  sheetCols?: 3 | 5
}

export type AssetKind = 'character' | 'prop' | 'image'
export const kindOf = (c: Pick<Character, 'kind'>): AssetKind | 'folder' => c.kind ?? 'character'
/** Só os personagens de verdade (sem objetos, imagens e pastas). */
export const onlyCharacters = (list: Character[]) => list.filter((c) => kindOf(c) === 'character')

export type Campaign = {
  id: string
  name: string
  description: string
  code: string
  cover: number
  role: 'gm' | 'player'
  owner?: boolean // quem criou (não pode deixar de ser mestre)
  members?: Member[] // só no modo online
  characterId?: string
  createdAt: number
  lastPlayed?: number
}

export type Member = { id: string; name: string; gm: boolean; owner: boolean }

/** Lê uma campanha do banco do jeito que a tela usa. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromDoc(id: string, x: any, uidv: string): Campaign {
  const gmIds: string[] = x.gmIds ?? [x.ownerId]
  const ids: string[] = x.memberIds ?? []
  return {
    id,
    name: x.name,
    description: x.description ?? '',
    code: x.code,
    cover: x.cover ?? 0,
    role: gmIds.includes(uidv) || x.ownerId === uidv ? 'gm' : 'player',
    owner: x.ownerId === uidv,
    members: ids.map((m) => ({
      id: m,
      name: x.members?.[m]?.name ?? 'Jogador',
      gm: gmIds.includes(m) || x.ownerId === m,
      owner: x.ownerId === m,
    })),
    characterId: x.members?.[uidv]?.characterId,
    createdAt: x.createdAt ?? 0,
    lastPlayed: x.members?.[uidv]?.lastPlayed,
  }
}

export const COLORS = ['#e0533d', '#3d8fe0', '#e0b83d', '#4fc38a', '#b07cf0', '#e07bb4', '#3dc4d0', '#d98a3d']
export const COVERS = [
  'linear-gradient(135deg,#3b2a5a,#1c3b52 60%,#173026)',
  'linear-gradient(135deg,#5a2a2a,#3a2416 60%,#1f1a14)',
  'linear-gradient(135deg,#1e4a3a,#1f3b4f 60%,#18202e)',
  'linear-gradient(135deg,#4f3a14,#5a2a2a 60%,#241820)',
  'linear-gradient(135deg,#25304f,#3b2a5a 60%,#1a1424)',
]

const uid = () => Math.random().toString(36).slice(2, 10)
export const newCode = (name: string) =>
  `${(name.replace(/[^A-Za-z]/g, '').slice(0, 4) || 'MESA').toUpperCase().padEnd(4, 'X')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`

type AccountState = {
  ready: boolean // já sabemos se tem alguém logado?
  profile: Profile | null
  characters: Character[]
  campaigns: Campaign[]

  /** Modo local: entra com nome e e-mail. Modo online: e-mail e senha (`create` = criar conta). */
  login: (name: string, email: string, password?: string, create?: boolean) => Promise<void>
  logout: () => void
  saveCharacter: (c: Omit<Character, 'id'> & { id?: string }) => Promise<string>
  deleteCharacter: (id: string) => Promise<void>
  /** Acervo: muda itens de pasta (undefined = raiz). */
  moveAssets: (ids: string[], folder: string | undefined) => Promise<void>
  /** Acervo: apaga a pasta; o que estava dentro sobe um nível. */
  deleteFolder: (id: string) => Promise<void>
  createCampaign: (name: string, description: string) => Promise<Campaign>
  joinCampaign: (code: string) => Promise<Campaign | null>
  deleteCampaign: (id: string) => Promise<void>
  setCampaignCharacter: (campaignId: string, characterId: string) => Promise<void>
  touchCampaign: (id: string) => void
  /** Dá ou tira o papel de Mestre de alguém da campanha (só online). */
  setGameMaster: (campaignId: string, memberId: string, gm: boolean) => Promise<void>
}

/** Campanhas de exemplo do modo local. */
function demoCampaigns(): Campaign[] {
  const now = Date.now()
  return [
    {
      id: 'demo-valdoria',
      name: 'As Crônicas de Cuthullus',
      description: 'Campanha de exemplo. Você é o Mestre.',
      code: 'VALD-2026',
      cover: 0,
      role: 'gm',
      owner: true,
      createdAt: now - 86400000 * 3,
      lastPlayed: now - 3600000,
    },
    {
      id: 'demo-pedraforte',
      name: 'Mesa de teste',
      description: 'Mesa de um amigo. Você entra como jogador.',
      code: 'PEDR-7K2Q',
      cover: 1,
      role: 'player',
      createdAt: now - 86400000 * 10,
      lastPlayed: now - 86400000 * 2,
    },
  ]
}

/** Mensagens de erro do Firebase em português simples. */
export function authError(e: unknown) {
  const code = (e as { code?: string }).code ?? ''
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found'))
    return 'E-mail ou senha incorretos.'
  if (code.includes('email-already-in-use')) return 'Já existe uma conta com esse e-mail. Use "Entrar".'
  if (code.includes('weak-password')) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (code.includes('invalid-email') || code.includes('missing-email')) return 'E-mail inválido.'
  if (code.includes('too-many-requests')) return 'Muitas tentativas. Espere um pouco e tente de novo.'
  if (code.includes('network')) return 'Sem conexão com a internet.'
  if (code.includes('permission-denied')) return 'Sem permissão. Confira as Regras do Firestore.'
  if (code.includes('operation-not-allowed')) return 'Login por e-mail/senha não está ativado no Firebase.'
  return 'Algo deu errado. Tente de novo.'
}

// ─── Modo online: escuta o banco e preenche a store ─────────────────
let stopUser: (() => void)[] = []

function listenUser(uidv: string, set: (p: Partial<AccountState>) => void) {
  stopUser.forEach((f) => f())
  stopUser = [
    onSnapshot(collection(db!, 'users', uidv, 'characters'), (snap) =>
      set({ characters: snap.docs.map((d) => ({ ...(d.data() as Character), id: d.id })) }),
    ),
    onSnapshot(query(collection(db!, 'campaigns'), where('memberIds', 'array-contains', uidv)), (snap) =>
      set({
        campaigns: snap.docs.map((d) => fromDoc(d.id, d.data(), uidv)),
      }),
    ),
  ]
}

export const useAccount = create<AccountState>()(
  persist(
    (set, get) => ({
      ready: !ONLINE,
      profile: null,
      characters: [],
      campaigns: [],

      login: async (name, email, password, createAccount) => {
        if (!ONLINE) {
          const prev = get().profile
          const profile: Profile = {
            id: prev?.email === email.trim().toLowerCase() ? prev.id : uid(),
            name: name.trim(),
            email: email.trim().toLowerCase(),
            color: prev?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)],
          }
          set({ profile, campaigns: get().campaigns.length ? get().campaigns : demoCampaigns() })
          return
        }
        if (createAccount) {
          const cred = await createUserWithEmailAndPassword(auth!, email.trim(), password!)
          await updateProfile(cred.user, { displayName: name.trim() })
          const color = COLORS[Math.floor(Math.random() * COLORS.length)]
          await setDoc(doc(db!, 'users', cred.user.uid), { name: name.trim(), color })
          set({ profile: { id: cred.user.uid, name: name.trim(), email: email.trim(), color } })
        } else {
          await signInWithEmailAndPassword(auth!, email.trim(), password!)
        }
      },
      logout: () => {
        if (ONLINE) {
          stopUser.forEach((f) => f())
          stopUser = []
          void signOut(auth!)
          set({ profile: null, characters: [], campaigns: [] })
        } else set({ profile: null })
      },

      saveCharacter: async (c) => {
        const id = c.id ?? uid()
        // o banco não aceita campos `undefined`: some com eles (ex.: tirar da pasta)
        const full = Object.fromEntries(Object.entries({ ...c, id }).filter(([, v]) => v !== undefined)) as Character
        if (ONLINE) {
          await setDoc(doc(db!, 'users', get().profile!.id, 'characters', id), full)
          return id
        }
        const exists = get().characters.some((x) => x.id === id)
        set({ characters: exists ? get().characters.map((x) => (x.id === id ? full : x)) : [...get().characters, full] })
        return id
      },
      moveAssets: async (ids, folder) => {
        const all = get().characters
        await Promise.all(
          all.filter((c) => ids.includes(c.id) && c.id !== folder).map((c) => get().saveCharacter({ ...c, folder })),
        )
      },
      deleteFolder: async (id) => {
        const all = get().characters
        const f = all.find((c) => c.id === id)
        if (!f) return
        await get().moveAssets(all.filter((c) => c.folder === id).map((c) => c.id), f.folder)
        await get().deleteCharacter(id)
      },
      deleteCharacter: async (id) => {
        if (ONLINE) {
          await deleteDoc(doc(db!, 'users', get().profile!.id, 'characters', id))
          return
        }
        set({
          characters: get().characters.filter((c) => c.id !== id),
          campaigns: get().campaigns.map((k) => (k.characterId === id ? { ...k, characterId: undefined } : k)),
        })
      },

      createCampaign: async (name, description) => {
        const c: Campaign = {
          id: uid() + uid(),
          name: name.trim() || 'Nova campanha',
          description: description.trim(),
          code: newCode(name),
          cover: Math.floor(Math.random() * COVERS.length),
          role: 'gm',
          owner: true,
          createdAt: Date.now(),
        }
        if (ONLINE) {
          const me = get().profile!
          await setDoc(doc(db!, 'campaigns', c.id), {
            name: c.name,
            description: c.description,
            code: c.code,
            cover: c.cover,
            ownerId: me.id,
            createdAt: c.createdAt,
            night: false,
            memberIds: [me.id],
            gmIds: [me.id],
            members: { [me.id]: { name: me.name } },
          })
          // o mundo começa só com os NPCs; os personagens entram quando os jogadores chegam
          const batch = writeBatch(db!)
          for (const t of INITIAL_TOKENS.filter((t) => !t.ownerId)) batch.set(doc(db!, 'campaigns', c.id, 'tokens', t.id), t)
          await batch.commit()
          return c
        }
        set({ campaigns: [c, ...get().campaigns] })
        return c
      },

      joinCampaign: async (code) => {
        const clean = code.trim().toUpperCase()
        if (!/^[A-Z]{2,4}-[A-Z0-9]{4}$/.test(clean)) return null
        if (ONLINE) {
          const me = get().profile!
          const snap = await getDocs(query(collection(db!, 'campaigns'), where('code', '==', clean), limit(1)))
          if (snap.empty) return null
          const d = snap.docs[0]
          const x = d.data()
          if (!x.memberIds?.includes(me.id))
            await updateDoc(d.ref, { memberIds: arrayUnion(me.id), [`members.${me.id}`]: { name: me.name } })
          return fromDoc(d.id, { ...x, memberIds: [...new Set([...(x.memberIds ?? []), me.id])] }, me.id)
        }
        const found = get().campaigns.find((c) => c.code === clean)
        if (found) return found
        const c: Campaign = {
          id: uid(),
          name: `Mesa ${clean}`,
          description: 'Campanha em que você entrou com um código.',
          code: clean,
          cover: Math.floor(Math.random() * COVERS.length),
          role: 'player',
          createdAt: Date.now(),
        }
        set({ campaigns: [c, ...get().campaigns] })
        return c
      },

      deleteCampaign: async (id) => {
        if (ONLINE) {
          const me = get().profile!
          const c = get().campaigns.find((x) => x.id === id)
          if (c?.owner) await deleteDoc(doc(db!, 'campaigns', id)) // quem criou apaga a campanha
          else await updateDoc(doc(db!, 'campaigns', id), { memberIds: arrayRemove(me.id), gmIds: arrayRemove(me.id) }) // os outros só saem
          return
        }
        set({ campaigns: get().campaigns.filter((c) => c.id !== id) })
      },
      setCampaignCharacter: async (campaignId, characterId) => {
        if (ONLINE) {
          await updateDoc(doc(db!, 'campaigns', campaignId), { [`members.${get().profile!.id}.characterId`]: characterId })
          return
        }
        set({ campaigns: get().campaigns.map((c) => (c.id === campaignId ? { ...c, characterId } : c)) })
      },
      setGameMaster: async (campaignId, memberId, gm) => {
        if (!ONLINE) return
        await updateDoc(doc(db!, 'campaigns', campaignId), { gmIds: gm ? arrayUnion(memberId) : arrayRemove(memberId) })
      },
      touchCampaign: (id) => {
        if (ONLINE) {
          void updateDoc(doc(db!, 'campaigns', id), { [`members.${get().profile!.id}.lastPlayed`]: Date.now() }).catch(() => {})
          return
        }
        set({ campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, lastPlayed: Date.now() } : c)) })
      },
    }),
    {
      name: 'vtt-conta',
      storage: createJSONStorage(() => {
        try {
          localStorage.setItem('__t', '1')
          localStorage.removeItem('__t')
          return {
            getItem: (k: string) => localStorage.getItem(k),
            removeItem: (k: string) => localStorage.removeItem(k),
            setItem: (k: string, v: string) => {
              try {
                localStorage.setItem(k, v)
              } catch {
                window.dispatchEvent(new CustomEvent('vtt-armazenamento-cheio'))
              }
            },
          }
        } catch {
          const mem = new Map<string, string>()
          return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) }
        }
      }),
      // online: os dados vêm do banco; nada fica salvo no navegador
      partialize: (s) => (ONLINE ? {} : { profile: s.profile, characters: s.characters, campaigns: s.campaigns }),
    },
  ),
)

// Online: acompanha o login (inclusive ao recarregar a página).
if (ONLINE) {
  onAuthStateChanged(auth!, async (user) => {
    if (!user) {
      useAccount.setState({ profile: null, ready: true })
      return
    }
    let name = user.displayName ?? user.email?.split('@')[0] ?? 'Jogador'
    let color = COLORS[0]
    try {
      const snap = await getDoc(doc(db!, 'users', user.uid))
      if (snap.exists()) {
        name = snap.data().name ?? name
        color = snap.data().color ?? color
      }
    } catch {
      /* sem perfil salvo ainda: usa o nome da conta */
    }
    useAccount.setState({ profile: { id: user.uid, name, email: user.email ?? '', color }, ready: true })
    listenUser(user.uid, (p) => useAccount.setState(p))
  })
}

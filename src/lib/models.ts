import { useGLTF } from '@react-three/drei'
import { LoaderUtils, TextureLoader } from 'three'
import type { GLTFLoader } from 'three-stdlib'
import { CHARACTERS, MODELS, modelUrl, type CharacterId, type ModelId } from './catalog'

// ─── Carregamento dos modelos ────────────────────────────────────────
// Normal: arquivos .glb, carregados direto pelo three.js.
//
// Prévia (VITE_MODEL_EXT=json): algumas hospedagens (como a prévia do Claude)
// não servem .glb e bloqueiam fetch() de "data:" URIs. Ali cada modelo vem como
// glTF-JSON com tudo embutido; este código decodifica o binário em memória,
// monta um .glb na hora e carrega as texturas por <img> (que é permitido).

const PREVIEW = import.meta.env.VITE_MODEL_EXT === 'json'

function base64ToBytes(b64: string) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** Empacota JSON + binário no formato .glb (cabeçalho + 2 blocos). */
function packGlb(json: object, bin: Uint8Array) {
  const enc = new TextEncoder().encode(JSON.stringify(json))
  const jsonLen = Math.ceil(enc.length / 4) * 4
  const binLen = Math.ceil(bin.length / 4) * 4
  const total = 12 + 8 + jsonLen + 8 + binLen
  const buf = new ArrayBuffer(total)
  const dv = new DataView(buf)
  const u8 = new Uint8Array(buf)
  dv.setUint32(0, 0x46546c67, true) // "glTF"
  dv.setUint32(4, 2, true)
  dv.setUint32(8, total, true)
  dv.setUint32(12, jsonLen, true)
  dv.setUint32(16, 0x4e4f534a, true) // "JSON"
  u8.fill(0x20, 20, 20 + jsonLen) // preenchimento com espaços
  u8.set(enc, 20)
  const b = 20 + jsonLen
  dv.setUint32(b, binLen, true)
  dv.setUint32(b + 4, 0x004e4942, true) // "BIN\0"
  u8.set(bin, b + 8)
  return buf
}

function previewLoader(loader: GLTFLoader) {
  // texturas por <img> em vez de fetch()
  loader.register((parser) => {
    ;(parser as unknown as { textureLoader: TextureLoader }).textureLoader = new TextureLoader(parser.options.manager)
    return { name: 'preview_img_textures' } as never
  })
  loader.load = (url, onLoad, _onProgress, onError) => {
    const manager = loader.manager
    manager.itemStart(url)
    const fail = (e: unknown) => {
      onError?.(e as ErrorEvent)
      manager.itemError(url)
      manager.itemEnd(url)
    }
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`)
        return r.json()
      })
      .then((json) => {
        const uri: string = json.buffers?.[0]?.uri ?? ''
        const bin = base64ToBytes(uri.slice(uri.indexOf(',') + 1))
        delete json.buffers[0].uri
        loader.parse(packGlb(json, bin), LoaderUtils.extractUrlBase(url), (gltf) => {
          onLoad(gltf)
          manager.itemEnd(url)
        }, fail)
      })
      .catch(fail)
  }
}

const extend = PREVIEW ? previewLoader : undefined

/** Carrega um modelo do catálogo (com cache: cada arquivo baixa uma vez só). */
export function useModel(id: ModelId | CharacterId) {
  return useGLTF(modelUrl(id), false, false, extend)
}

/** Baixa todos os modelos logo no início: trocar de cena fica instantâneo. */
export function preloadAllModels() {
  for (const id of [...MODELS, ...CHARACTERS]) useGLTF.preload(modelUrl(id), false, false, extend)
}

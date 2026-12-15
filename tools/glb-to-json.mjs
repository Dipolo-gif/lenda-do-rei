// Converte dist/models/*.glb em glTF JSON com tudo embutido (data URIs).
// Só é usado para publicar a prévia em hospedagens que não servem .glb.
// Uso: node tools/glb-to-json.mjs dist/models
import { NodeIO, Format } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2]
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(dir, f))
  const { json, resources } = await io.writeJSON(doc, { format: Format.GLTF })
  const toData = (uri, mime) => `data:${mime};base64,${Buffer.from(resources[uri]).toString('base64')}`
  for (const b of json.buffers ?? []) if (b.uri && resources[b.uri]) b.uri = toData(b.uri, 'application/octet-stream')
  for (const im of json.images ?? []) if (im.uri && resources[im.uri]) im.uri = toData(im.uri, im.mimeType ?? 'image/png')
  fs.writeFileSync(path.join(dir, f.replace(/\.glb$/, '.json')), JSON.stringify(json))
  fs.rmSync(path.join(dir, f))
}
console.log('ok')

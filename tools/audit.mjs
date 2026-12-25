import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const files = readdirSync('dist', { recursive: true }).filter((f) => statSync('dist/' + f).isFile())
const html = readFileSync('dist/index.html', 'utf-8')
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
const paths = refs.flatMap((ref) => {
  if (ref.startsWith('#')) {
    assert.ok(html.includes('id="' + ref.slice(1) + '"'), ref)
    return []
  }
  const resolved = new URL(ref, 'http://localhost/SEAGULL/')
  assert.equal(resolved.origin, 'http://localhost')
  assert.ok(resolved.pathname.startsWith('/SEAGULL/'), ref)
  return resolved.pathname.slice(9)
})
for (const f of paths) assert.ok(files.includes(f), f)
const sound = files.filter((f) => f.endsWith('.mp3'))
assert.equal(sound.length, 18)
const size = { initialPayload: 0, initialDecoded: 0, sound: 0, total: 0 }
for (const f of files) {
  assert.match(
    f,
    /^(?:index\.html|gull\.svg|assets\/[\w-]+\.(?:js|css)|sound\/[a-z]+\.mp3|licenses\/(?:three|rapier)\.txt)$/,
  )
  const bytes = readFileSync('dist/' + f)
  size.total += bytes.length
  if (sound.includes(f)) size.sound += bytes.length
  if (!f.startsWith('licenses/')) {
    size.initialDecoded += bytes.length
    size.initialPayload += Math.min(bytes.length, gzipSync(bytes, { level: 9 }).length)
  }
}
console.log(files.length, 'static files. Byte counts', size)

// The static host intentionally has no root or SPA fallback. Match exact case even on APFS.
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { extname } from 'node:path'
export const base = '/SEAGULL/'
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain',
}
export function preview(port = 4173) {
  const routes = new Map()
  const entries = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  for (const entry of entries) {
    const file = entry.parentPath + '/' + entry.name,
      route = file.slice(5)
    const type = types[extname(route)]
    const raw = readFileSync(file),
      gzip = gzipSync(raw, { level: 9 })
    routes.set(base + route, { type, raw, gzip })
  }
  routes.set(base, routes.get(base + 'index.html'))
  return createServer((req, res) => {
    const route = new URL(req.url, 'http://localhost').pathname
    const record = routes.get(route)
    if (!record?.type) {
      res.writeHead(404).end()
      return
    }
    const compressed =
      req.headers['accept-encoding']?.includes('gzip') && record.gzip.length < record.raw.length
    const bytes = compressed ? record.gzip : record.raw
    res.writeHead(200, {
      'Content-Type': record.type,
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(compressed ? { 'Content-Encoding': 'gzip' } : {}),
    })
    res.end(bytes)
  }).listen(port, '127.0.0.1')
}
if (process.argv[1]?.endsWith('serve.mjs')) {
  preview().on('listening', () => console.log('Seagull preview at http://127.0.0.1:4173/SEAGULL/'))
}

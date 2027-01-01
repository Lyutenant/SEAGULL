// Compile the real game in memory. Opening the resulting file must never need
// a server, the project folder, or permission to read neighbouring files.
import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const sound = Object.fromEntries(
  readdirSync('public/sound')
    .filter((file) => /^[a-z]+\.mp3$/.test(file))
    .sort()
    .map((file) => [file.slice(0, -4), readFileSync('public/sound/' + file, 'base64')]),
)
assert.equal(Object.keys(sound).length, 24)
const { output } = await build({
  configFile: false,
  mode: 'standalone',
  publicDir: false,
  envDir: false,
  define: { __SEAGULL_MP3__: JSON.stringify(sound) },
  build: {
    write: false,
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { input: 'src/main.ts' },
  },
})

const script = output.find((entry) => entry.type === 'chunk' && entry.isEntry)
const css = output.find((entry) => entry.type === 'asset' && entry.fileName.endsWith('.css'))
assert.ok(script && css && output.length === 2, 'All code and styles must fit in two inline tags')
assert.deepEqual([...script.imports, ...script.dynamicImports], [])
assert.doesNotMatch(css.source, /url\s*\(|@import|<\/style/i)
const icon = 'data:image/svg+xml;base64,' + readFileSync('public/gull.svg', 'base64')
const notices = ['three', 'rapier']
  .map((name) => name + '\n' + readFileSync('public/licenses/' + name + '.txt', 'utf8'))
  .join('\n')
assert.doesNotMatch(notices, /<\/script/i)

const html = readFileSync('index.html', 'utf8')
  .replace('./gull.svg', icon)
  .replace('</head>', () => '<style>' + css.source + '</style>\n  </head>')
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    () =>
      '<script type="text/plain" id="licenses">' +
      notices +
      '</script>\n' +
      '<script type="module">\n' +
      script.code.replace(/<\/script/gi, '<\\/script') +
      '\n</script>',
  )
assert.ok(html.includes(icon) && html.includes('id="licenses"'))
assert.doesNotMatch(html, /<(?:script|img|audio|source)\b[^>]*\bsrc\s*=|<link\b[^>]*href="(?!data:)/i)
writeFileSync('Seagull.html', html)
console.log('Ready to play. Double-click Seagull.html (' + Buffer.byteLength(html) + ' bytes).')

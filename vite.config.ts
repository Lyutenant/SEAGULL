import { defineConfig } from 'vite'
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/SEAGULL/' : '/',
  // The compatibility distribution embeds Rapier WASM. Keep it in its own measured chunk.
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@dimforge')) return 'rigid'
          if (id.includes('/three/')) return 'three'
        },
      },
    },
  },
}))

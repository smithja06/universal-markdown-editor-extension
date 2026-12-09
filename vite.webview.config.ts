import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: fileURLToPath(new URL('./extension', import.meta.url)),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { 'folio-dictionary-en': fileURLToPath(new URL('./node_modules/dictionary-en', import.meta.url)) } },
  build: {
    outDir: 'dist/webview',
    assetsInlineLimit: 0,
    license: { fileName: 'THIRD_PARTY_NOTICES.md' },
  },
})

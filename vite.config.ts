import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'STEM Memory Lab',
        short_name: 'STEM Lab',
        description:
          'Offline-first spaced-repetition trainer for mathematics and physics formulas, identities, constants and techniques.',
        theme_color: '#3b5bdb',
        background_color: '#f7f8fa',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        categories: ['education'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app shell, KaTeX fonts (woff2 only) and every worksheet PDF
        // so the app and all worksheets work with no network after the first load.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest,json,pdf}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        // PDFs are opened in a new tab: never answer those requests with the app shell
        navigateFallbackDenylist: [/\.pdf$/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})

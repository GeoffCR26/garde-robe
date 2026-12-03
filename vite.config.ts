import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base: './' permet d'héberger l'app dans un sous-dossier (GitHub Pages, etc.)
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Ma garde-robe',
        short_name: 'Garde-robe',
        description: 'Mes vêtements et mes tenues',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            // moteur du détourage (fichiers lourds) : mis en cache au premier usage
            urlPattern: ({ url }) => /\.(wasm|mjs)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'detourage-moteur' }
          },
          {
            // modèle de détourage téléchargé au premier usage puis gardé en cache
            urlPattern: ({ url }) => url.hostname.includes('staticimgly.com'),
            handler: 'CacheFirst',
            options: { cacheName: 'detourage-modele', expiration: { maxEntries: 60 } }
          },
          {
            urlPattern: ({ url }) => url.hostname.includes('fonts.g'),
            handler: 'CacheFirst',
            options: { cacheName: 'polices' }
          }
        ]
      }
    })
  ]
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/training/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,webp,png,webmanifest}'], navigateFallback: '/training/index.html' },
      manifest: {
        name: 'Training', short_name: 'Training', lang: 'de', display: 'standalone', orientation: 'portrait',
        start_url: '/training/', scope: '/training/', background_color: '#111417', theme_color: '#111417',
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }],
      },
    }),
  ],
  test: { globals: true, environment: 'jsdom' },
});

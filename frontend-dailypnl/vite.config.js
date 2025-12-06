import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'Daily PNL Manager',
        short_name: 'DailyPNL',
        description: 'Gestión de PNL Diario estilo SAP Fiori',
        theme_color: '#354a5f',
        icons: [
          {
            src: 'pwa-192x192.png', // Tendrás que crear estos íconos luego en public/
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3333', // Tu backend Express
        changeOrigin: true,
        secure: false,
      }
    }
  }
});
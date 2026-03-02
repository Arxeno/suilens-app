import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [
    vue(),
    vuetify({ autoImport: true }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api/lenses': {
        target: 'http://catalog-service:3001',
        changeOrigin: true,
      },
      '/api/orders': {
        target: 'http://order-service:3002',
        changeOrigin: true,
      },
      '/api/inventory': {
        target: 'http://inventory-service:3003',
        changeOrigin: true,
      },
      '/api/branches': {
        target: 'http://inventory-service:3003',
        changeOrigin: true,
      },
    },
  },
});

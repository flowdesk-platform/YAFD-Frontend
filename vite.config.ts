import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.GATEWAY_URL || 'http://127.0.0.1:18947',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})

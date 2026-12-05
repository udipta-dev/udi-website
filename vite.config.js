import { defineConfig } from 'vite'

// the score board runs in `npm run api` while developing
const api = { proxy: { '/api': { target: 'http://127.0.0.1:8788', changeOrigin: false } } }

export default defineConfig({
  server: api,
  preview: api,
  // stamps room files so browsers can cache them for a year and still get every update
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
})

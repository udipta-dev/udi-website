import { defineConfig } from 'vite'

export default defineConfig({
  // stamps room files so browsers can cache them for a year and still get every update
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
})

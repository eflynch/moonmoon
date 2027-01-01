import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 4300,
    strictPort: true,
    // The API (Pages Functions + local D1) runs under `wrangler pages dev`.
    proxy: {
      '/api': 'http://localhost:8788',
      '/guest-api': 'http://localhost:8788',
      '/open': 'http://localhost:8788',
    },
  },
  test: {
    globals: true,
  },
})

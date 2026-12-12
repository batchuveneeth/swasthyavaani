/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Symptom AI server (`npm run dev:server`, port 8787). Without it the app falls back to its rules.
      '/ai': 'http://127.0.0.1:8787',
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'ai-server/**/*.test.ts'],
  },
})

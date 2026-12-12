/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // A simulated browser DOM for React Testing Library.
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    // RTL unmounts after each test only when it can find afterEach.
    globals: false,
    coverage: { include: ['src/**/*.{ts,tsx}'], exclude: ['src/test/**', 'src/main.tsx'] },
  },
})

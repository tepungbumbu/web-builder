/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite + React config for the editor app. The Vitest block colocates unit
// tests with the app and runs them in a jsdom environment so React Testing
// Library can mount components.
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy API calls to the local Fastify server (apps/api) in dev so the
    // browser sees same-origin requests (cookies/CSRF work without CORS).
    proxy: { '/api': 'http://localhost:3011' },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    // Unit tests live under src/; Playwright E2E specs (e2e/) are excluded.
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/__tests__/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/__tests__/**', 'src/main.tsx'],
    },
  },
});

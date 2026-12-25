import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const RESERVATIONS = `http://localhost:${process.env.RESERVATIONS_PORT ?? 4001}`;
const AVAILABILITY = `http://localhost:${process.env.AVAILABILITY_PORT ?? 4002}`;

// In development the browser talks to one origin. /api/<service>/... is proxied to that
// service with the prefix removed, so /api/reservations/auth/login -> :4001/auth/login.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/reservations': {
        target: RESERVATIONS,
        rewrite: (path) => path.replace(/^\/api\/reservations/, ''),
      },
      '/api/availability': {
        target: AVAILABILITY,
        rewrite: (path) => path.replace(/^\/api\/availability/, ''),
      },
    },
  },
  test: {
    name: 'web',
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});

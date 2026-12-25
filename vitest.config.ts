import { defineConfig } from 'vitest/config';

// `npm test` runs every workspace's unit tests at once.
// The e2e suite is slower on purpose and runs separately with `npm run test:e2e`.
export default defineConfig({
  test: {
    projects: ['packages/*', 'services/*', 'apps/web'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'services/*/src/**', 'apps/web/src/**'],
      exclude: ['**/*.test.*', '**/test/**'],
    },
  },
});

import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'e2e',
    environment: 'node',
    globalSetup: ['./src/global-setup.ts'],
    include: ['tests/**/*.e2e.test.ts'],
    // The flows share one database and one pair of running services, so run files in order
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});

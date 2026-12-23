import { defineConfig } from 'vitest/config';

// Full test run: unit tests + API tests. API tests need the PostgreSQL test database.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    setupFiles: ['tests/setupEnv.ts'],
    fileParallelism: false, // API tests share one database, so files run one after another
    testTimeout: 20000,
    hookTimeout: 60000,
  },
});

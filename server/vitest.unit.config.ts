import { defineConfig } from 'vitest/config';

// Unit tests only: no database required.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/setupEnv.ts'],
  },
});

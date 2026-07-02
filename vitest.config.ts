import { defineConfig } from 'vitest/config';

// The domain layer is pure TypeScript with no React Native imports, so it runs
// directly in Node. We scope tests to src/domain to keep RN out of the runner.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

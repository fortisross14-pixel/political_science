import { defineConfig } from 'vitest/config';

// Only the measurement scripts; `npm test` never runs them.
export default defineConfig({ test: { environment: 'node', include: ['scripts/*.perf.ts'], testTimeout: 600_000 } });

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', env: { NODE_ENV: 'test', SQLITE_FILE: ':memory:', VENDORVET_TODAY: '2026-12-12' }, pool: 'forks' },
});

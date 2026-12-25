import { defineConfig } from '@playwright/test';
import { rmSync } from 'node:fs';
import path from 'node:path';

const API = 'http://localhost:4100';
const WEB = 'http://localhost:3100';
const dataDir = path.resolve('.e2e');
// Config is loaded again in each worker; only the first load may reset the database.
if (process.env.TEST_WORKER_INDEX === undefined) rmSync(dataDir, { recursive: true, force: true });

// Runs against its own ports and a throwaway database, never the real one.
export default defineConfig({
  testDir: './e2e',
  reporter: 'list',
  timeout: 30_000,
  expect: { timeout: 15_000 },
  use: { baseURL: WEB, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'npm --prefix backend start',
      url: `${API}/api/health`,
      env: { PORT: '4100', JWT_SECRET: 'e2e-only', TURSO_DATABASE_URL: `file:${path.join(dataDir, 'e2e.sqlite')}`, LOG_LEVEL: 'silent' },
    },
    {
      command: 'npx next dev -p 3100',
      url: `${WEB}/login`,
      env: { API_BASE_URL: API, NEXTAUTH_URL: WEB, NEXTAUTH_SECRET: 'e2e-only', LOG_LEVEL: 'silent' },
    },
  ],
});

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

dotenv.config({ path: path.join(root, '.env') });

/**
 * Playwright config for the API layer.
 *
 * The base URL never lives in the tests: it comes from `.env` (see
 * `.env.example`) with a public default so the suite runs out of the box.
 */
export default defineConfig({
  testDir: path.join(here, 'specs'),
  outputDir: path.join(here, 'reports', 'artifacts'),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(here, 'reports', 'html'), open: 'never' }],
    ['allure-playwright'],
  ],
  use: {
    baseURL: process.env.API_BASE_URL ?? 'https://dummyjson.com',
    extraHTTPHeaders: { Accept: 'application/json' },
  },
});

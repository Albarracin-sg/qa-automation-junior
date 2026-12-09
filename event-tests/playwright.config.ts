import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

dotenv.config({ path: path.join(root, '.env') });

/**
 * Playwright config for the Kafka event suite.
 *
 * A single worker: the tests share one broker and one topic, and running them
 * in parallel would only add noise without adding coverage.
 */
export default defineConfig({
  testDir: path.join(here, 'specs'),
  outputDir: path.join(here, 'reports', 'artifacts'),
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [['list'], ['allure-playwright']],
});

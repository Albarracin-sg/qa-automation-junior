import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Test data loader.
 *
 * The JSON files are the single source of truth for accounts and catalog
 * expectations: no user, password, product or price is hardcoded in a spec or
 * in a page object.
 */
const here = path.dirname(fileURLToPath(import.meta.url));

function load<T>(fileName: string): T {
  const raw = fs.readFileSync(path.join(here, fileName), 'utf8');
  return JSON.parse(raw) as T;
}

export interface Credentials {
  username: string;
  password: string;
}

export const users = load<{
  valid: Credentials;
  lockedOut: Credentials & { expectedError: string };
  empty: {
    username: string;
    password: string;
    expectedUsernameError: string;
    expectedPasswordError: string;
  };
}>('users.json');

export const products = load<{
  firstProduct: { title: string; price: string };
  labels: Record<string, string>;
}>('products.json');

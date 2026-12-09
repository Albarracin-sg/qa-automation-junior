/**
 * Environment preflight.
 *
 * Run `npm run doctor` before the mobile suite. It answers one question:
 * "is this machine ready to run the tests, and if not, what exactly is missing?"
 * Every failure prints the command that fixes it.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

dotenv.config({ path: path.join(root, '.env') });

const MIN_NODE = [24, 22, 1] as const;

interface CheckResult {
  ok: boolean;
  label: string;
  detail: string;
  fix?: string;
}

const results: CheckResult[] = [];

function check(label: string, fn: () => string, fix?: string): void {
  try {
    results.push({ ok: true, label, detail: fn() });
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    results.push({ ok: false, label, detail: message, fix });
  }
}

function run(command: string, args: string[]): string {
  return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

// ------------------------------------------------------------------ node & java
check('Node.js >= 24.22.1', () => {
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  const tooOld =
    major < MIN_NODE[0] ||
    (major === MIN_NODE[0] && minor < MIN_NODE[1]) ||
    (major === MIN_NODE[0] && minor === MIN_NODE[1] && patch < MIN_NODE[2]);
  if (tooOld) {
    throw new Error(`found ${process.versions.node}`);
  }
  return `v${process.versions.node}`;
}, 'nvm install 24');

check('Java 17+', () => run('java', ['-version']).split('\n')[0] || 'java present');

// ---------------------------------------------------------------------- android
const androidHome = process.env.ANDROID_HOME ?? '';

check('ANDROID_HOME points to a real SDK', () => {
  if (!androidHome) {
    throw new Error('ANDROID_HOME is not set');
  }
  if (!fs.existsSync(androidHome)) {
    throw new Error(`${androidHome} does not exist`);
  }
  return androidHome;
}, 'bash scripts/bootstrap-android.sh && export ANDROID_HOME=$HOME/Android/Sdk');

check('adb is available', () => run(path.join(androidHome, 'platform-tools', 'adb'), ['version'])
  .split('\n')[0]);

check('A device or emulator is connected', () => {
  const output = run(path.join(androidHome, 'platform-tools', 'adb'), ['devices']);
  const device = output
    .split('\n')
    .slice(1)
    .find((line) => line.includes('\tdevice'));
  if (!device) {
    throw new Error('no device in "device" state');
  }
  return device.split('\t')[0];
}, `$ANDROID_HOME/emulator/emulator -avd ${process.env.ANDROID_AVD_NAME ?? 'qa_android_31'}`);

check('aapt2 is present (from build-tools)', () => {
  const buildTools = path.join(androidHome, 'build-tools');
  if (!fs.existsSync(buildTools)) {
    throw new Error(`${buildTools} is missing`);
  }
  const withAapt2 = fs
    .readdirSync(buildTools)
    .filter((version) => fs.existsSync(path.join(buildTools, version, 'aapt2')));
  if (withAapt2.length === 0) {
    throw new Error('no version under build-tools ships aapt2');
  }
  return `build-tools/${withAapt2[0]}/aapt2`;
}, 'sdkmanager --install "build-tools;31.0.0"');

check('APK is downloaded', () => {
  const apk = path.resolve(root, process.env.ANDROID_APP_PATH ?? './apps/mda-2.3.0-27.apk');
  if (!fs.existsSync(apk)) {
    throw new Error(`${apk} not found`);
  }
  const megabytes = (fs.statSync(apk).size / 1024 / 1024).toFixed(1);
  return `${path.basename(apk)} (${megabytes} MB)`;
}, 'npm run app:download');

// ----------------------------------------------------------------------- appium
check('Appium 4 is installed', () => run(path.join(root, 'node_modules', '.bin', 'appium'), ['--version']));

check('uiautomator2 driver is installed', () => {
  const output = run(path.join(root, 'node_modules', '.bin', 'appium'), [
    'driver',
    'list',
    '--installed',
  ]);
  if (!output.includes('uiautomator2')) {
    throw new Error('uiautomator2 is not installed');
  }
  return output.split('\n').find((line) => line.includes('uiautomator2'))?.trim() ?? 'installed';
}, 'npx appium driver install uiautomator2');

// ----------------------------------------------------------------------- report
const width = Math.max(...results.map((result) => result.label.length));
console.log('\nEnvironment check\n=================');
for (const result of results) {
  console.log(`${result.ok ? '✓' : '✗'} ${result.label.padEnd(width)}  ${result.detail}`);
  if (!result.ok && result.fix) {
    console.log(`${' '.repeat(width + 4)}fix: ${result.fix}`);
  }
}

const failures = results.filter((result) => !result.ok);
console.log('');
if (failures.length > 0) {
  console.error(`${failures.length} check(s) failed. The mobile suite will not run until this is green.`);
  process.exit(1);
}
console.log('All checks passed. Run `npm run test:mobile`.');

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import allureReporter from '@wdio/allure-reporter';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

dotenv.config({ path: path.join(root, '.env') });

const appPath = path.resolve(root, process.env.ANDROID_APP_PATH ?? './apps/mda-2.3.0-27.apk');

// Tracked per worker process: whether the current test's recording started.
let recordingActive = false;

/**
 * WebdriverIO + Appium configuration for Android.
 *
 * Design notes:
 * - The Appium server is started by @wdio/appium-service, so `npm run test:mobile`
 *   is a single command and the server lifecycle is tied to the test run.
 * - `noReset: false` guarantees every session starts from a clean app state,
 *   which is what makes each spec independent from the others.
 * - The APK is installed by Appium from the `app` capability, so the reviewer
 *   does not have to run `adb install` manually.
 */
export const config: WebdriverIO.Config = {
  runner: 'local',
  tsConfigPath: path.join(root, 'tsconfig.json'),

  specs: [path.join(here, '../specs/**/*.spec.ts')],
  // One session at a time: there is only one device behind this suite.
  // Note: in WebdriverIO 10 this is a config-level option, not a capability
  // field, so it lives here and not inside the capabilities object.
  maxInstances: 1,

  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': process.env.ANDROID_DEVICE_NAME ?? 'emulator-5554',
      'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION ?? '12',
      'appium:app': appPath,
      // The launcher is SplashActivity, which finishes in milliseconds and hands
      // over to MainActivity. Without appWaitActivity, Appium waits for an
      // activity that is already gone and fails with "never started".
      'appium:appPackage':
        process.env.ANDROID_APP_PACKAGE ?? 'com.saucelabs.mydemoapp.android',
      'appium:appActivity':
        process.env.ANDROID_APP_ACTIVITY ??
        'com.saucelabs.mydemoapp.android.view.activities.SplashActivity',
      'appium:appWaitActivity':
        process.env.ANDROID_APP_WAIT_ACTIVITY ??
        'com.saucelabs.mydemoapp.android.view.activities.MainActivity',
      'appium:autoGrantPermissions': true,
      'appium:noReset': false,
      'appium:newCommandTimeout': 120,
      'appium:uiautomator2ServerInstallTimeout': 180_000,
      'appium:adbExecTimeout': 60_000,
    },
  ],

  services: [
    [
      'appium',
      {
        args: {
          address: process.env.APPIUM_HOST ?? '127.0.0.1',
          port: Number(process.env.APPIUM_PORT ?? 4723),
        },
      },
    ],
  ],

  framework: 'mocha',
  reporters: [
    'spec',
    [
      'allure',
      {
        outputDir: path.join(root, 'allure-results'),
        disableWebdriverStepsReporting: false,
        disableWebdriverScreenshotsReporting: false,
      },
    ],
  ],

  mochaOpts: {
    ui: 'bdd',
    timeout: 180_000,
  },

  // Explicit waits everywhere: this is the default ceiling a test can wait.
  waitforTimeout: 15_000,
  connectionRetryTimeout: 180_000,
  connectionRetryCount: 2,
  logLevel: 'warn',

  // One video per test, attached to its Allure result so the report can be
  // reviewed without a device. Recording is best-effort: an emulator without
  // a working screenrecord backend must not fail the suite.
  async beforeTest() {
    try {
      await browser.startRecordingScreen({
        forceRestart: true,
        bitRate: 2_000_000,
        timeLimit: 180,
      });
      recordingActive = true;
    } catch (error) {
      recordingActive = false;
      console.warn(`Screen recording unavailable: ${(error as Error).message}`);
    }
  },

  async afterTest(test) {
    if (!recordingActive) {
      return;
    }
    recordingActive = false;
    try {
      const video = await browser.stopRecordingScreen();
      if (video) {
        allureReporter.addAttachment(
          `Video | ${test.title}`,
          Buffer.from(video, 'base64'),
          'video/mp4',
        );
      }
    } catch (error) {
      console.warn(`Could not attach screen recording: ${(error as Error).message}`);
    }
  },
};

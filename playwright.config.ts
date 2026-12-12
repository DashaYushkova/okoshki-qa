import { defineConfig, devices, type PlaywrightTestConfig, type Project } from '@playwright/test';
import { BASE_URL, IS_CI } from './src/config/env';

/**
 * Device matrix.
 *
 * Desktop: Chrome (two sizes) and Safari.
 * Mobile:  iPhones from the smallest 320 px screen to the 440 px Pro Max,
 *          Google Pixels, Samsung Galaxy phones, a foldable and two tablets.
 *
 * Chromium-based devices run in branded Google Chrome (channel "chrome"),
 * Apple devices run in WebKit, the engine behind Safari.
 */
const chrome = { channel: 'chrome' as const };

const deviceProjects: Project[] = [
  // ── Desktop ─────────────────────────────────────────────────────────────
  { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], ...chrome } },
  { name: 'desktop-chrome-fhd', use: { ...devices['Desktop Chrome'], ...chrome, viewport: { width: 1920, height: 1080 } } },
  { name: 'desktop-safari', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
  // ── iPhone / iPad (WebKit) ──────────────────────────────────────────────
  { name: 'iphone-se', use: { ...devices['iPhone SE'] } }, // 320×568, the narrowest screen we support
  { name: 'iphone-se-3', use: { ...devices['iPhone SE (3rd gen)'] } }, // 375×667
  { name: 'iphone-15', use: { ...devices['iPhone 15'] } }, // 393×659
  { name: 'iphone-17-pro-max', use: { ...devices['iPhone 17 Pro Max'] } }, // 440×763
  { name: 'ipad-mini', use: { ...devices['iPad Mini'] } }, // 768×1024
  // ── Google Pixel (Chrome) ───────────────────────────────────────────────
  { name: 'pixel-7', use: { ...devices['Pixel 7'], ...chrome } }, // 412×839
  { name: 'pixel-10-pro-xl', use: { ...devices['Pixel 10 Pro XL'], ...chrome } }, // 448×921
  // ── Samsung Galaxy (Chrome) ─────────────────────────────────────────────
  { name: 'galaxy-s9', use: { ...devices['Galaxy S9+'], ...chrome } }, // 320×658
  { name: 'galaxy-s24', use: { ...devices['Galaxy S24'], ...chrome } }, // 360×780
  { name: 'galaxy-a55', use: { ...devices['Galaxy A55'], ...chrome } }, // 480×1040
  { name: 'galaxy-z-fold-7', use: { ...devices['Galaxy Z Fold 7'], ...chrome } }, // 984×1016 unfolded
  { name: 'galaxy-tab-s9', use: { ...devices['Galaxy Tab S9'], ...chrome } }, // 640×1024
];

/**
 * FORCE_CHROMIUM=1 runs every device profile in Chrome (keeping its viewport, touch and user agent).
 * Useful on machines where WebKit can't be installed. CI never sets it.
 */
if (process.env.FORCE_CHROMIUM) {
  for (const p of deviceProjects) {
    const use = (p.use ?? {}) as { defaultBrowserType?: string };
    if (use.defaultBrowserType === 'webkit') p.use = { ...p.use, defaultBrowserType: 'chromium', ...chrome } as Project['use'];
  }
}

/**
 * Suites on pause: their pages are still being built, so their tests run neither in CI nor locally, and their
 * failures never reach the stand verdict. Dasha, 10 Dec 2026, 00:06: «Одна привычка» until she says to test it again.
 * RUN_PAUSED=1 runs them anyway (locally, on purpose).
 */
// «Одна привычка» was paused 10 Dec 2026, 00:06–19:59, and 11 Dec 2026, 14:00 – 12 Dec 2026, 20:40; back in the runs on
// Dasha's word (12 Dec 2026, 19:44: «пусть будут в прогонах»)
export const PAUSED_SUITES: string[] = [];
const paused = process.env.RUN_PAUSED ? [] : PAUSED_SUITES.map((s) => new RegExp(`[\\/]${s}[\\/]`));

const reporter: PlaywrightTestConfig['reporter'] = IS_CI
  ? [['blob'], ['github'], ['list']]
  : [['html', { open: 'never' }], ['list']];

export default defineConfig({
  testDir: './tests',
  snapshotPathTemplate: '{testDir}/../snapshots/{testFileDir}/{testFileName}/{arg}--{projectName}{ext}',
  fullyParallel: true,
  forbidOnly: IS_CI,
  // Baselines come only from CI (Linux). Locally a missing baseline fails instead of being written.
  updateSnapshots: process.env.CI ? 'missing' : 'none',
  retries: IS_CI ? 2 : 0,
  workers: IS_CI ? 3 : undefined,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css', maxDiffPixelRatio: 0.015 },
  },
  reporter,
  use: {
    baseURL: BASE_URL,
    locale: 'ru-RU',
    timezoneId: 'Asia/Tbilisi',
    colorScheme: 'dark',
    trace: IS_CI ? 'retain-on-failure' : 'on-first-retry',
    screenshot: 'only-on-failure',
    video: IS_CI ? 'retain-on-failure' : 'off',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
  },
  projects: [
    // HTTP-level checks (assets, manifests, service workers, SEO, redirects): no browser, run once.
    { name: 'static', testMatch: /.*\.static\.spec\.ts/, testIgnore: paused, use: { browserName: 'chromium', ...chrome } },
    ...deviceProjects.map((p) => ({ ...p, testIgnore: [/.*\.static\.spec\.ts/, ...paused] })),
  ],
});

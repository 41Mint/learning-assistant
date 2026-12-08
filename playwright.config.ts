import { defineConfig } from '@playwright/test';

const testPort = 5187;
const pagesPreview = process.env.MINTRY_TEST_PAGES === '1';
const baseURL = `http://localhost:${testPort}${pagesPreview ? '/mintry/' : ''}`;

export default defineConfig({
  testDir: './tests',
  testMatch: pagesPreview ? '**/pages-preview.spec.ts' : undefined,
  testIgnore: pagesPreview ? undefined : '**/pages-preview.spec.ts',
  workers: 1,
  timeout: 45_000,
  use: { baseURL, channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true, timezoneId: 'Asia/Shanghai' },
  webServer: {
    command: pagesPreview
      ? `npm run preview -- --mode pages --port ${testPort} --strictPort`
      : `npm run dev -- --port ${testPort} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

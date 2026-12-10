import { defineConfig, devices } from '@playwright/test';

// E2E: збірка з мок-бекендом (VITE_BACKEND=mock) і локальний сервер.
// PW_CHROMIUM — шлях до вже встановленого Chromium (необов'язково; інакше `npx playwright install chromium`).
const launchOptions = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4180', trace: 'retain-on-failure', launchOptions, locale: 'uk-UA' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions, locale: 'uk-UA' } },
  ],
  webServer: {
    command: 'npx vite build --mode e2e --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4180 --strictPort',
    url: 'http://localhost:4180',
    reuseExistingServer: false,
    timeout: 60000,
  },
});

import { defineConfig } from '@playwright/test';

// Тесты собирают страницу с поддельным адресом сервера и подменяют его ответы.
// Используется установленный Chrome (channel), браузер отдельно не скачивается.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    channel: process.env.PW_CHANNEL ?? 'chrome',
    trace: 'off',
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_API_URL: 'https://api.test/exec', BASE: '/' },
  },
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: './coverage/browser',
  reporter: 'list',
  timeout: 20000,
  use: { baseURL: 'http://127.0.0.1:41937', channel: 'chrome', serviceWorkers: 'block' },
  webServer: {
    command: 'vite preview --host 127.0.0.1 --port 41937 --strictPort',
    url: 'http://127.0.0.1:41937',
    reuseExistingServer: false,
  },
});

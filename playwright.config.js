const { defineConfig } = require('@playwright/test');

// Runs against a local static server by default.
// Point it at a deployment with: BASE_URL=https://<app>.vercel.app npx playwright test
module.exports = defineConfig({
  testDir: './e2e',
  timeout: 30000,
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:4173',
    screenshot: 'only-on-failure',
    viewport: { width: 430, height: 900 }
  },
  webServer: process.env.BASE_URL ? undefined : {
    command: 'python3 -m http.server 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: true
  }
});

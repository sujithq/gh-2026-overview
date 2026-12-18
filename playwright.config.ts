import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: '**/review.spec.ts',
  timeout: 320000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5186/gh-2026-overview/',
    channel: process.env.EDGE ? 'msedge' : undefined,
    launchOptions: { args:['--enable-unsafe-swiftshader'] },
  },
  webServer: { command:'npm start -- --host 127.0.0.1 --port 5186 --strictPort',
    url:'http://127.0.0.1:5186/gh-2026-overview/', reuseExistingServer:true },
  projects: [
    { name:'desktop', use:{ viewport:{width:1366,height:768} } },
    { name:'mobile', use:{ viewport:{width:390,height:844}, hasTouch:true, isMobile:true } },
  ],
})

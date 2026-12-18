import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: '**/review.spec.ts',
  timeout: 320000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4186/gh-2026-overview/',
    channel: process.env.EDGE ? 'msedge' : undefined,
    launchOptions: { args:['--enable-unsafe-swiftshader'] },
  },
  webServer: { command:'npm run build && vite preview --host 127.0.0.1 --port 4186 --strictPort',
    url:'http://127.0.0.1:4186/gh-2026-overview/' },
  projects: [
    { name:'desktop', use:{ viewport:{width:1366,height:768} } },
    { name:'mobile', use:{ viewport:{width:390,height:844}, hasTouch:true, isMobile:true } },
  ],
})

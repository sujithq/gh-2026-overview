import { defineConfig } from '@playwright/test'

const root = 'http://127.0.0.1:4186/'
const nested = 'http://127.0.0.1:4187/gh-2026-overview/'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/review.spec.ts',
  timeout: 320000,
  workers: 1,
  use: {
    channel: process.env.EDGE ? 'msedge' : undefined,
    launchOptions: { args:['--enable-unsafe-swiftshader'] },
  },
  webServer: [root, nested].map(url => {
    const { port, pathname } = new URL(url)
    return { command:`vite preview --host 127.0.0.1 --port ${port} --base ${pathname} --strictPort`, url }
  }),
  projects: [
    { name:'desktop', use:{ baseURL:root, viewport:{width:1366,height:768} } },
    { name:'mobile', use:{ baseURL:nested, viewport:{width:390,height:844}, hasTouch:true, isMobile:true } },
  ],
})

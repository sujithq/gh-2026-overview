import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { defineConfig } from 'vite'

if (!existsSync('public/data/2026.json')) {
  mkdirSync('public/data', { recursive: true })
  copyFileSync('fixtures/2026.sample.json', 'public/data/2026.json')
}
export default defineConfig({ base: '/gh-2026-overview/' })

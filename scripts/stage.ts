import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { prepareCalendar } from './calendar.ts'
import { stageNarration } from './narration.ts'

// Load the same public settings as the browser only after projecting this profile.
const snapshot = prepareCalendar()
const { modelName } = await import('../src/config/districts.ts')
const { transform } = await import('../src/data.ts')
const { skyline } = await import('./stl.ts')
const bytes = await skyline(transform(snapshot))
if (process.argv.includes('--print-only')) {
  mkdirSync('dist',{recursive:true})
  writeFileSync(`dist/${modelName}`,bytes)
} else {
  rmSync('.skyline/public',{recursive:true,force:true})
  mkdirSync('.skyline/public/data',{recursive:true})
  writeFileSync(`.skyline/public/data/${snapshot.year}.json`,JSON.stringify(snapshot))
  stageNarration()
  writeFileSync(`.skyline/public/${modelName}`,bytes)
}
console.log(`One solid · ${bytes.readUInt32LE(80)} triangles`)

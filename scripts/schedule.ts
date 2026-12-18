import { existsSync } from 'node:fs'
import { config, current, dayCount, freezeDate, frozen } from './config.ts'

export function schedule(year: number, date: string, scheduled: boolean, hasFreeze: boolean) {
  const end = `${year+1}-01-01`
  if (scheduled && (date < `${year}-01-01` || date > end || hasFreeze)) return 'skip'
  if (date > end && !hasFreeze) throw Error('Missing frozen snapshot. Supply a reviewed final fixture before publishing.')
  return date === end && !hasFreeze ? 'freeze' : 'publish'
}

if (import.meta.main) {
  const mode = schedule(config.year,new Date().toISOString().slice(0,10),process.env.GITHUB_EVENT_NAME==='schedule',existsSync(frozen))
  if (mode !== 'skip') {
    console.log('publish=true')
    console.log(`freeze=${mode==='freeze'}`)
    console.log(`snapshot=${current}`)
    console.log(`target=${frozen}`)
    console.log(`date=${freezeDate}`)
    console.log(`days=${dayCount(config.year)}`)
  }
}

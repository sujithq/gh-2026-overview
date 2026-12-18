import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { type Config, config, current, dayCount, frozen, readJSON, shortName, slug } from './config.ts'

const count = z.number().int().nonnegative()
const snapshot = z.strictObject({
  username: z.string(), year:z.number(), asOf:z.iso.date(),
  days:z.array(z.strictObject({
    date:z.iso.date(), count, repos:z.record(z.string().regex(/^(?:[\w-]+\/)?[\w.-]+$/),count),
  })),
})

export function checkedSnapshot(input: unknown, settings: Config) {
  const parsed = snapshot.safeParse(input)
  if (!parsed.success) throw Error('Invalid snapshot shape. Run npm run data.')
  const data = parsed.data
  if (data.username !== settings.username || data.year !== settings.year ||
      data.days.length !== dayCount(settings.year)) throw Error('Wrong account, year or calendar length. Run npm run data.')
  const excluded = new Set(settings.exclude)
  data.days.forEach((day,i) => {
    if (day.date !== new Date(Date.UTC(settings.year,0,i+1)).toISOString().slice(0,10) ||
        (day.date > data.asOf && (day.count || Object.keys(day.repos).length)))
      throw Error('Invalid snapshot dates. Run npm run data.')
    day.repos = Object.fromEntries(Object.entries(day.repos)
      .map(([name,n])=>[shortName(name,settings.username),n] as const)
      .filter(([name])=>!excluded.has(name)))
  })
  return data
}

export function prepareCalendar() {
  const source = [frozen,current,`fixtures/${slug}.sample.json`].find(file=>existsSync(file))
  if (!source) throw Error(`Missing calendar for ${slug}. Run npm run data or supply fixtures/${slug}.sample.json.`)
  const data = checkedSnapshot(readJSON(source),config)
  const names = new Set(data.days.flatMap(d=>Object.keys(d.repos)))
  const { username, displayName, year, featured, districts } = config
  rmSync('.skyline/public',{recursive:true,force:true})
  mkdirSync('.skyline/public/data',{recursive:true})
  writeFileSync('.skyline/settings.json',JSON.stringify({
    username, displayName:displayName ?? username, year, featured,
    districts:districts.map(d=>({...d,repos:d.repos.filter(name=>names.has(name))})),
  }))
  writeFileSync(`.skyline/public/data/${year}.json`,JSON.stringify(data))
  return data
}

if (import.meta.main) prepareCalendar()

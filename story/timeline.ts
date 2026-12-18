import timing from './timing.json' with { type:'json' }
import { type City, format, monthName, rank, top } from '../src/data'
import { districts, group } from '../src/config/districts'

export type Key = keyof typeof timing
export type Stop = 'route' | 'month' | 'streak'
export type Shot = {
  focus: number[]
  scene: 'single' | 'wide' | 'street' | 'night'
  label: string
  detail: string
  accent?: number
}
export const landing = 1.7
export const tail = 0.35
export const printDuration = 5
export const duration = Object.values(timing).flatMap(c => c.lines)
  .reduce((seconds, l) => seconds + l.duration + landing + tail, printDuration)
export const visits = { energy: 0, web: 5, platform: 4 }
export type Visit = keyof typeof visits

export function timeline(c: City, first: Visit = 'energy') {
  const range = (start: number, length: number) => c.days.slice(start, start + length).map(d => d.i)
  const span = (ids: number[]) => `${format(c.days[ids[0]].date)} – ${format(c.days[ids.at(-1)!].date)}`
  const wide = (label: string, detail: string, focus: number[] = []): Shot =>
    ({ scene: 'wide', label, detail, focus })
  const street = (focus: number[], label: string, detail: string, accent?: number): Shot =>
    ({ scene: 'street', focus, label, detail, accent })
  function chapter(id: Key, a: Shot, b: Shot, stop?: Stop) {
    return { id, title: timing[id].title, cues: timing[id].lines.map((line, i) =>
      ({ ...line, shot: i ? b : a, stop: i === (stop === 'route' ? 1 : 0) ? stop : undefined })) }
  }
  const visitsInOrder = (Object.keys(visits) as Visit[]).sort((a,b) =>
    a === first ? -1 : b === first ? 1 : c.totals[visits[b]] - c.totals[visits[a]])
  const month = rank(c.months)[0]
  const week = rank(c.weeks)[0]
  const inWeek = (w: number) => c.days.filter(d => d.week === w).map(d => d.i)
  const quiet = rank(c.weeks).reverse().find(w => {
    const ids = inWeek(w)
    return ids.length === 7 && c.days[ids[6]].date <= c.asOf
  })!
  const peak = c.days[c.peaks[0]]
  const streak = range(c.streak.start, c.streak.length)
  const overview = wide(`${c.total.toLocaleString('en-US')} contributions`, '53 weeks · Sunday to Saturday')
  const single: Shot = { scene: 'single', focus: [0], label: '1 January', detail: `${c.days[0].count} contributions` }
  return [
    chapter('first', single, overview),
    chapter('map', overview, wide('Choose your route', 'A colour for each district'), 'route'),
    ...visitsInOrder.map(key => {
      const district = visits[key], day = c.days[c.districtPeaks[district]]
      const leader = top(day.repos).find(([name]) => group(name) === district)
      return chapter(key,
        wide(districts[district].name, `${c.totals[district].toLocaleString('en-US')} public contributions`,
          c.days.filter(d => d.district === district).map(d => d.i)),
        street([day.i], `${format(day.date)} · ${day.counts[district]} in district`, leader?.[0] ?? '', district))
    }),
    chapter('month', wide('The busiest month', 'Read the silhouette'),
      wide(monthName(month), `${c.months[month].toLocaleString('en-US')} contributions`,
        c.days.filter(d => d.month === month).map(d => d.i)), 'month'),
    chapter('peak', street(inWeek(week), span(inWeek(week)), `${c.weeks[week]} contributions`),
      street([peak.i], format(peak.date), `${peak.count} contributions · Year high`)),
    chapter('streak', wide('The longest streak', 'Consecutive active days'),
      wide(`${streak.length} days`, span(streak), streak), 'streak'),
    chapter('quiet', street(inWeek(quiet), span(inWeek(quiet)), `${c.weeks[quiet]} contributions`), overview),
    chapter('night', { ...street([c.days.findLast(d => d.count)!.i], 'December', 'Looking back'), scene: 'night' },
      { ...overview, scene: 'night' }),
  ]
}

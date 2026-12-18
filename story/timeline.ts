import generated from '../.skyline/timing.json' with { type:'json' }
import type { Timing } from '../scripts/narration'
import { type City, format, monthName, rank, top } from '../src/data'
import { districts, featured, group } from '../src/config/districts'

const timing: Timing = generated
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
export const visits = Object.fromEntries(featured.map(id=>[id,districts.findIndex(d=>d.id===id)]))

export function timeline(c: City, first = featured[0]) {
  const range = (start: number, length: number) => c.days.slice(start, start + length).map(d => d.i)
  const span = (ids: number[]) => `${format(c.days[ids[0]].date)} – ${format(c.days[ids.at(-1)!].date)}`
  const wide = (label: string, detail: string, focus: number[] = []): Shot =>
    ({ scene: 'wide', label, detail, focus })
  const street = (focus: number[], label: string, detail: string, accent?: number): Shot =>
    ({ scene: 'street', focus, label, detail, accent })
  function chapter(id: string, a: Shot, b: Shot, stop?: Stop) {
    return { id, title: timing[id].title, cues: timing[id].lines.map((line, i) =>
      ({ ...line, shot: i ? b : a, stop: i === (stop === 'route' ? 1 : 0) ? stop : undefined })) }
  }
  const visitsInOrder = featured.toSorted((a,b) =>
    a === first ? -1 : b === first ? 1 : c.totals[visits[b]] - c.totals[visits[a]])
  const month = rank(c.months)[0]
  const week = rank(c.weeks)[0]
  const inWeek = (w: number) => c.days.filter(d => d.week === w).map(d => d.i)
  const quiet = rank(c.weeks).reverse().find(w => {
    const ids = inWeek(w)
    return ids.length === 7 && c.days[ids[6]].date <= c.asOf
  })
  const peak = c.days[c.peaks[0]]
  const streak = range(c.streak.start, c.streak.length)
  const overview = wide(`${c.total.toLocaleString('en-US')} contributions`, `${c.weeks.length} weeks · Sunday to Saturday`)
  const single: Shot = { scene: 'single', focus: [0], label: '1 January', detail: `${c.days[0].count} contributions` }
  return [
    chapter('first', single, overview),
    chapter('map', overview, wide('Choose your route', 'A colour for each district'), 'route'),
    ...visitsInOrder.map(key => {
      const district = visits[key], day = c.days[c.districtPeaks[district]]
      const leader = top(day.repos).find(([name]) => group(name) === district)
      const empty = wide(districts[district].name,'No public activity in this district')
      if (!leader) return chapter(key,empty,empty)
      return chapter(key,
        wide(districts[district].name, `${c.totals[district].toLocaleString('en-US')} public contributions`,
          c.days.filter(d => d.district === district).map(d => d.i)),
        street([day.i], `${format(day.date)} · ${day.counts[district]} in district`, leader?.[0] ?? '', district))
    }),
    chapter('month', wide('The busiest month', 'Read the silhouette'),
      c.total ? wide(monthName(month), `${c.months[month].toLocaleString('en-US')} contributions`,
        c.days.filter(d => d.month === month).map(d => d.i)) : overview, c.total ? 'month' : undefined),
    chapter('peak', peak ? street(inWeek(week), span(inWeek(week)), `${c.weeks[week]} contributions`) : overview,
      peak ? street([peak.i], format(peak.date), `${peak.count} contributions · Year high`) : overview),
    chapter('streak', wide('The longest streak', 'Consecutive active days'),
      wide(`${streak.length} ${streak.length === 1 ? 'day' : 'days'}`, streak.length ? span(streak) : 'No active days', streak),
      streak.length >= 3 ? 'streak' : undefined),
    chapter('quiet', quiet === undefined ? wide('Room to breathe','No complete week yet') :
      street(inWeek(quiet), span(inWeek(quiet)), `${c.weeks[quiet]} contributions`), overview),
    chapter('night', { ...street([c.days.findLast(d => d.count && d.month===11)?.i ?? c.days.length-1], 'December', 'Looking back'), scene: 'night' },
      { ...overview, scene: 'night' }),
  ]
}

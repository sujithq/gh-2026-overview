import { districts, group, other } from './config/districts.ts'

export type Sample = { date: string; count: number; repos: Record<string, number> }
export const monthName = (month: number) => new Date(Date.UTC(2000, month)).toLocaleString('en', { month: 'long', timeZone:'UTC' })
export const format = (date: string) => new Date(date).toLocaleString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })
export const rank = (values: number[]) => values.map((_, i) => i).sort((a, b) => values[b] - values[a])
export const top = (repos: Record<string, number>) => Object.entries(repos).sort((a,b) => b[1] - a[1])

export function transform(snapshot: { asOf: string; days: Sample[] }) {
  const totals = districts.map(() => 0)
  const offset = new Date(snapshot.days[0].date).getUTCDay()
  const months = Array<number>(12).fill(0), weeks = Array<number>(Math.ceil((offset+snapshot.days.length)/7)).fill(0)
  const repos: Record<string, number> = Object.create(null)
  const days = snapshot.days.map((day, i) => {
    const month = Number(day.date.slice(5, 7)) - 1
    const week = Math.floor((i + offset) / 7)
    const counts = districts.map(() => 0)
    let remaining = day.count
    for (const [repo, value] of Object.entries(day.repos)) {
      counts[group(repo)] += value
      remaining -= value
      repos[repo] = (repos[repo] ?? 0) + value
    }
    counts[other] += Math.max(0, remaining)
    counts.forEach((n, index) => totals[index] += n)
    months[month] += day.count
    weeks[week] += day.count
    return { ...day, i, month, week, row: (i + offset) % 7, counts,
      district: day.count ? rank(counts)[0] : other }
  })
  function run(active: boolean) {
    let best = { start: 0, length: 0 }, length = 0
    for (const day of days) {
      if (day.date > snapshot.asOf) break
      length = (day.count > 0) === active ? length + 1 : 0
      if (length > best.length) best = { start: day.i - length + 1, length }
    }
    return best
  }
  const peaks = rank(days.map(d => d.count)).filter(i => days[i].count)
  const beacons = new Set(peaks.slice(0, 5))
  for (const month of months.keys()) {
    const peak = peaks.find(i => days[i].month === month)
    if (peak !== undefined) beacons.add(peak)
  }
  return { days, totals, months, weeks, peaks, beacons, streak: run(true), quiet: run(false),
    total: months.reduce((a,b) => a+b), repos: top(repos).slice(0,5), asOf: snapshot.asOf,
    strongest: rank(totals).filter(i => i !== other && totals[i] > 0),
    districtPeaks: totals.map((_, index) => rank(days.map(d => d.counts[index]))[0]) }
}
export type City = ReturnType<typeof transform>
export const printWidth = (city: City) => 10 + city.weeks.length * 2.5

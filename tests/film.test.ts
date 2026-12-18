import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { transform, type Sample } from '../src/data'
import { group, other } from '../src/config/districts'
import { duration, timeline } from '../story/timeline'

const city = transform(JSON.parse(readFileSync('fixtures/2026.sample.json','utf8')))
describe('calendar', () => {
  it('keeps the official calendar including both partial weeks', () => {
    expect(city.days[0]).toMatchObject({ week:0, row:4 })
    expect(city.days.at(-1)).toMatchObject({ week:52, row:4 })
    expect(city.total).toBe(12484)
    expect(city.repos[0]).toEqual(['myenergy',7661])
    expect(city.streak).toEqual({ start:0, length:352 })
    expect(city.quiet.length).toBe(0)
    expect(city.peaks.slice(0,5).every(i => city.beacons.has(i))).toBe(true)
    expect(new Set([...city.beacons].map(i => city.days[i].month)).size).toBe(12)
  })
  it('combines related projects and leaves unattributed work in Other', () => {
    const days: Sample[] = [1,0,7,10,0].map((count,i) => ({
      date:`2026-01-0${i+1}`,count,repos:{},
    }))
    days[2].repos = { ghccp:2, ptu:2, glow:3 }
    const sample = transform({ days, asOf:'2026-01-05' })
    expect(sample.days[2].district).toBe(group('gh-cost-compass'))
    expect(sample.days[3].district).toBe(other)
    expect(sample.streak).toEqual({ start:2, length:2 })
    expect(sample.total).toBe(18)
  })
})
it('keeps both shots, the narration and caption cues aligned through a branch', () => {
  const route = timeline(city,'platform')
  expect(route[2].id).toBe('platform')
  expect(new Set(route.map(ch=>ch.id)).size).toBe(route.length)
  const cues = route.flatMap(ch=>ch.cues)
  expect(cues.filter(c=>c.stop).map(c=>c.stop)).toEqual(['route','month','streak'])
  expect(duration).toBeGreaterThan(180)
  expect(duration).toBeLessThan(240)
  const script = readFileSync('story/script.md','utf8')
  for (const cue of cues) {
    expect(cue.shot.label).toBeTruthy()
    expect(readFileSync(`public/audio/${cue.file}`).length).toBeGreaterThan(1000)
    expect(script).toContain(cue.captions.map(c=>c.text).join(' '))
    expect(readFileSync(`public/audio/${cue.file.replace('.mp3','.ogg')}`).toString('ascii',0,4)).toBe('OggS')
    expect(cue.words.map(w=>w.text).join(' ')).toBe(cue.captions.map(c=>c.text).join(' '))
    cue.words.forEach((w,i) => expect(w.at).toBeLessThan(cue.words[i+1]?.at ?? cue.duration))
    cue.captions.forEach((c,i) => {
      expect(cue.words.some(w=>w.at === c.at && c.text.startsWith(w.text))).toBe(true)
      expect(c.at).toBeLessThan(cue.captions[i+1]?.at ?? cue.duration)
    })
  }
})

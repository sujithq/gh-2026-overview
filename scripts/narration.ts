import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import approved from '../story/approved.json' with { type:'json' }
import { config, type Config, readJSON } from './config.ts'

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const master = readFileSync('story/script.md','utf8').replaceAll('\r','').trim()
type Section = { title:string; lines:string[] }

export function plan(settings: Config) {
  const {username,displayName,year,districts,featured,narrator} = settings
  const profile = digest({username,displayName,year,
    districts:districts.toSorted((a,b)=>a.id.localeCompare(b.id)),featured:featured.toSorted()})
  const sections: Record<string,Section> = Object.create(null)
  for (const part of master.split('\n## ').slice(1)) {
    const [heading,...body] = part.split('\n')
    const [id,title] = heading.split(' | ')
    sections[id] = {title,lines:body.join('\n').trim().split('\n\n')}
  }
  const personal = profile === approved.profile
  if (!personal) {
    // Personal observations and colours from the original film are not reusable.
    const shared = ['first','map','month','peak','streak','quiet','night']
    for (const id of Object.keys(sections)) if (!shared.includes(id)) delete sections[id]
    sections.first.lines[0] = "It's New Year's Day. This is the first plot on a calendar that will become a city."
    sections.map.lines[1] = 'The ground takes its colour from the work that led that day. Choose where we touch down first.'
    for (const [i,id] of featured.entries()) {
      const title = districts.find(d=>d.id===id)!.name
      const lines = [
        ['Follow the highlighted plots. The same district can turn up in different streets, months apart.',
          'Each address brings together the projects that shared a day. You can inspect their public activity later.'],
        ['Look at the ground between the towers. Its colour tells you which district led the day, not how tall the tower is.',
          'Even a project that never led a day can have a place here. Look for its name in the list beside a roof.'],
        ['A neighbourhood on this map is a collection of projects. Its borders follow the work rather than the streets.',
          'The calendar sets the height of each roof. The public projects tell another part of that story.'],
      ][i%3]
      sections[id] = {title,lines}
    }
    sections.peak.lines[1] = 'Look for the highest roof. The beacons mark monthly highs and days that stand out across the skyline.'
    sections.streak.lines[1] = 'An unbroken stretch connects days with activity. Even the lowest roof counts just as much as a high one.'
    sections.quiet.lines[0] = 'Now look for some breathing room. A week can take a very different shape from its neighbours.'
    sections.night.lines[1] = 'The streets are yours now. Pick a roof, follow a colour, or find your own way back to January.'
  }
  const script = personal ? master : JSON.stringify(sections)
  const {engine,voice,locale,style,pronunciations,kokoroVoice} = narrator
  const key = digest(engine === 'mai'
    ? {username,year,script,engine,voice,locale,style,pronunciations}
    : {username,year,script,engine,kokoroVoice,locale,pronunciations})
  return {sections,narrator,key,output:`recordings/${key}`,approved:key===approved.recording}
}

const cue = z.strictObject({at:z.number().nonnegative(),text:z.string().min(1)})
const recording = z.record(z.string(),z.strictObject({
  title:z.string(),lines:z.array(z.strictObject({
    file:z.string(),duration:z.number().positive(),captions:z.array(cue).min(1),words:z.array(cue),
  })).length(2),
}))
export type Timing = z.infer<typeof recording>

export function stageNarration() {
  const take = plan(config)
  const path = take.approved ? 'story/timing.json' : `${take.output}/timing.json`
  const audio = take.approved ? 'public/audio' : take.output
  if (!existsSync(path)) throw Error(`No matching narration. Run tools/narration/${config.narrator.engine==='mai'?'harper':'render'}.py for this profile.`)
  const timing = recording.parse(readJSON(path))
  mkdirSync('.skyline/public/audio',{recursive:true})
  if (Object.keys(timing).length !== Object.keys(take.sections).length) throw Error('Unexpected recording chapters')
  for (const [id,section] of Object.entries(take.sections)) {
    if (timing[id]?.title !== section.title || section.lines.length !== 2) throw Error(`Stale chapter: ${id}`)
    timing[id].lines.forEach((line,i)=>{
      if (line.file !== `${id}-${i}.mp3` || line.captions.map(c=>c.text).join(' ') !== section.lines[i])
        throw Error(`Recording does not match ${id} line ${i+1}`)
      for (const ext of ['mp3','ogg']) {
        const name = `${id}-${i}.${ext}`
        copyFileSync(`${audio}/${name}`,`.skyline/public/audio/${name}`)
      }
    })
  }
  writeFileSync('.skyline/timing.json',JSON.stringify(timing))
}

if (import.meta.main && process.argv.includes('--plan')) process.stdout.write(JSON.stringify(plan(config)))

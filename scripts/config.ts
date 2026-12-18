import { readFileSync } from 'node:fs'
import { z } from 'zod'

const text = z.string().trim().min(1).max(100).regex(/^[^\p{Cc}]+$/u)
const username = z.string().max(39).regex(/^[a-z\d]+(?:-[a-z\d]+)*$/i).toLowerCase()
const repo = z.string().regex(/^(?:[a-z\d-]+\/)?[\w.-]+$/i).toLowerCase()
const id = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)
const schema = z.strictObject({
  username, displayName: text.optional(), year: z.number().int().min(2008).max(9998),
  exclude: z.array(repo),
  districts: z.array(z.strictObject({
    id, name: text, color: z.string().regex(/^#[0-9a-f]{6}$/i), repos: z.array(repo),
  })),
  featured: z.array(id).min(1),
  narrator: z.strictObject({
    engine: z.enum(['mai','kokoro']),
    voice: z.string().regex(/^[a-zA-Z][a-zA-Z0-9-]*$/),
    locale: z.string().regex(/^en-[A-Z]{2}$/),
    style: z.string().regex(/^[a-z][a-z_-]*$/),
    auditions: z.array(z.string().regex(/^en-[A-Z]{2}-[A-Za-z][A-Za-z0-9-]*$/)),
    kokoroVoice: z.string().regex(/^[ab][fm]_[a-z0-9_]+$/),
    pronunciations: z.record(text,text),
  }),
})
export type Config = z.infer<typeof schema>
export function shortName(name: string, owner: string) {
  const lower = name.toLowerCase()
  return lower.startsWith(`${owner}/`) ? lower.slice(owner.length+1) : lower
}

export function validate(input: unknown) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw Error(`Invalid skyline.config.json: ${parsed.error.issues.map(
    i => `${i.path.join('.') || 'root'} (${i.code})`).join(', ')}`)
  const config = parsed.data
  if (config.narrator.engine === 'kokoro' && !['en-US','en-GB'].includes(config.narrator.locale))
    throw Error('Kokoro supports en-US and en-GB for this English script')
  const ids = new Set<string>()
  config.exclude = config.exclude.map(name=>shortName(name,config.username))
  const repos = new Set(config.exclude)
  for (const district of config.districts) {
    if (ids.has(district.id) || ['first','map','month','peak','streak','quiet','night'].includes(district.id))
      throw Error('Duplicate or reserved district id')
    ids.add(district.id)
    district.repos = district.repos.map(name=>shortName(name,config.username))
    for (const name of district.repos) {
      if (repos.has(name)) throw Error(`Duplicate or excluded repository in district ${district.id}`)
      repos.add(name)
    }
  }
  if (!config.districts.some(d=>d.id==='other' && !d.repos.length))
    throw Error('Define one "other" district with an empty repos list')
  if (new Set(config.featured).size !== config.featured.length ||
      config.featured.some(key=>!ids.has(key) || key==='other'))
    throw Error('Featured districts must be distinct configured ids, not "other"')
  return config
}

export function readJSON(file: string): unknown {
  const source = readFileSync(file,'utf8')
  try { return JSON.parse(source) }
  catch { throw Error(`Invalid JSON in ${file}`) }
}
export const config = validate(readJSON('skyline.config.json'))
export const slug = `${config.username}-${config.year}`
export const frozen = `fixtures/${slug}.final.json`
export const current = `public/data/${slug}.json`
export const dayCount = (year: number) => (Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000

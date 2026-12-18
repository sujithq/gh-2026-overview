import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { config, current, frozen, readJSON, shortName } from './config.ts'
import { checkedSnapshot } from './calendar.ts'

const { username, year } = config
const from = `${year}-01-01T00:00:00Z`
const to = `${year}-12-31T23:59:59Z`
const asOf = new Date().toISOString().slice(0, 10)
mkdirSync('public/data', { recursive: true })
if (existsSync(frozen)) {
  writeFileSync(current,JSON.stringify(checkedSnapshot(readJSON(frozen),config)))
  process.exit(0)
}
const token = process.env.GH_TOKEN || execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim()
type Entry = { occurredAt: string; commitCount?: number }
type Bucket = {
  repository: { nameWithOwner: string; visibility: string }
  contributions: { nodes: Entry[]; pageInfo: { hasNextPage: boolean } }
}
type CalendarDay = { date: string; contributionCount: number }
type Collection = {
  contributionCalendar: { weeks: { contributionDays: CalendarDay[] }[]; totalContributions: number }
  commits: Bucket[]; issues: Bucket[]; pulls: Bucket[]
}
async function read(start: string, end: string, fields: string): Promise<Collection> {
  const query = `query($login: String!, $start: DateTime!, $end: DateTime!) {
    user(login:$login) { contributionsCollection(from:$start,to:$end) { ${fields} } }
  }`
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login:username, start, end } }),
  })
  if (!response.ok) throw Error(`GitHub returned ${response.status}`)
  const result = await response.json()
  if (result.errors || !result.data?.user) throw Error('GitHub GraphQL failed to return complete contribution data')
  return result.data.user.contributionsCollection
}
const { contributionCalendar } = await read(from, to,
  'contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }')
const days = contributionCalendar.weeks.flatMap(w => w.contributionDays)
  .map(({ date, contributionCount }) => ({ date, count: contributionCount, repos: Object.create(null) as Record<string, number> }))
if (days.reduce((n, d) => n + d.count, 0) !== contributionCalendar.totalContributions)
  throw Error('Incomplete contribution calendar')
const byDate = new Map(days.map(d => [d.date, d]))
const fields = ['commit', 'issue', 'pullRequest'].map((kind, i) =>
  `${['commits', 'issues', 'pulls'][i]}: ${kind}ContributionsByRepository(maxRepositories:100) {
    repository { nameWithOwner visibility }
    contributions(first:100) { pageInfo { hasNextPage } nodes { occurredAt ${i === 0 ? 'commitCount' : ''} } }
  }`).join('\n')

// Each repository has an independent cursor. Split overflowing windows before
// counting anything so no connection is truncated or counted twice.
async function collect(start: number, end: number): Promise<void> {
  const iso = (time: number) => new Date(time).toISOString().replace('.000', '')
  const data = await read(iso(start), iso(end), fields)
  const groups = [data.commits, data.issues, data.pulls]
  if (groups.some(g => g.length === 100 || g.some(b => b.contributions.pageInfo.hasNextPage))) {
    const dayMs = 86_400_000
    const middle = Math.ceil((start + end) / (2 * dayMs)) * dayMs - 1000
    if (middle >= end) throw Error('Repository or contribution limit on one day')
    await collect(start, middle)
    await collect(middle + 1000, end)
    return
  }
  for (const { repository, contributions } of groups.flat()) {
    if (repository.visibility !== 'PUBLIC') continue
    const repo = shortName(repository.nameWithOwner,username)
    if (config.exclude.includes(repo)) continue
    for (const event of contributions.nodes) {
      // GitHub may include a boundary day in both adjacent commit windows.
      if (event.occurredAt.slice(0, 10) < iso(start).slice(0, 10) ||
          event.occurredAt.slice(0, 10) > iso(end).slice(0, 10)) continue
      const day = byDate.get(event.occurredAt.slice(0, 10))
      if (!day) throw Error('Event outside calendar')
      day.repos[repo] = (Object.hasOwn(day.repos, repo) ? day.repos[repo] : 0) + (event.commitCount ?? 1)
    }
  }
}
await collect(Date.parse(from), Date.parse(to))
writeFileSync(current, JSON.stringify(checkedSnapshot({ username,year,asOf,days },config), null, 2) + '\n')
